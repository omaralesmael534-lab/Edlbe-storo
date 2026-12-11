import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import QRCode from "qrcode";
import { z } from "zod";
import {
  CryptoCurrency,
  CryptoNetwork,
  LedgerEntryType,
  PaymentMethodCode,
  PaymentStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/auth/jwt";
import { calculatePackagePrice } from "@/lib/currency/converter";
import {
  buildCryptoQrPayload,
  isCurrencyNetworkSupported,
} from "@/server/payments/crypto-networks";
import { debitWallet } from "@/server/wallet/ledger";
import { triggerOrderFulfillment } from "@/server/fulfillment/router";

const createOrderSchema = z.object({
  idempotencyKey: z.string().min(8).max(100),
  packageId: z.string().min(1),
  serverId: z.string().optional(),
  playerId: z.string().min(2).max(64),
  quantity: z.number().int().min(1).max(20).default(1),
  countryCode: z.string().min(2).max(4).default("SY"),
  currencyCode: z.enum(["USD", "SYP", "TRY", "SAR", "AED", "EUR", "USDT", "USDC"]).default("USD"),
  paymentMethod: z.nativeEnum(PaymentMethodCode),
  cryptoNetwork: z.nativeEnum(CryptoNetwork).optional(),
  couponCode: z.string().optional(),
  guestEmail: z.string().email().optional(),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const orders = await prisma.order.findMany({
    where: { userId: session.userId },
    include: { game: true, package: true, server: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // 1. Idempotency check
    const existingOrder = await prisma.order.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { cryptoRequest: true, manualProof: true },
    });
    if (existingOrder) {
      return NextResponse.json({ order: existingOrder, idempotentReplay: true });
    }

    // 2. Validate payment method enabled
    const pmConfig = await prisma.paymentMethodConfig.findUnique({
      where: { code: input.paymentMethod },
    });
    if (!pmConfig || !pmConfig.isEnabled) {
      return NextResponse.json({ error: "Selected payment method is currently disabled" }, { status: 400 });
    }

    // 3. Load Package, Game, Currency
    const pkg = await prisma.package.findUnique({
      where: { id: input.packageId },
      include: { game: true },
    });
    if (!pkg || !pkg.isActive || !pkg.game.isActive) {
      return NextResponse.json({ error: "Package or game not available" }, { status: 404 });
    }

    let currency = await prisma.currency.findUnique({
      where: { code: input.currencyCode },
    });
    if (!currency) {
      const GLOBAL_DEFAULTS: Record<string, { nameAr: string; nameEn: string; nameTr: string; symbol: string; rateToUsd: number }> = {
        SAR: { nameAr: "ريال سعودي", nameEn: "Saudi Riyal", nameTr: "Suudi Riyali", symbol: "SAR", rateToUsd: 3.75 },
        AED: { nameAr: "درهم إماراتي", nameEn: "UAE Dirham", nameTr: "BAE Dirhemi", symbol: "AED", rateToUsd: 3.6725 },
        EUR: { nameAr: "يورو", nameEn: "Euro", nameTr: "Euro", symbol: "€", rateToUsd: 0.92 },
      };
      const def = GLOBAL_DEFAULTS[input.currencyCode];
      if (def) {
        currency = await prisma.currency.create({
          data: { code: input.currencyCode, ...def, decimals: 2, isActive: true },
        });
      }
    }
    if (!currency || !currency.isActive) {
      return NextResponse.json({ error: "Unsupported currency" }, { status: 400 });
    }

    // 4. Optional coupon validation
    let couponDiscountPct = Number(pkg.discountPct);
    if (input.couponCode) {
      const coupon = await prisma.coupon.findUnique({
        where: { code: input.couponCode.trim().toUpperCase() },
      });
      if (coupon && coupon.isActive && coupon.expiresAt > new Date() && coupon.usedCount < coupon.maxUses) {
        couponDiscountPct += Number(coupon.discountPct);
      }
    }

    // 5. Authoritative server-side price & FX snapshot calculation
    const pricing = calculatePackagePrice({
      baseCostUsd: Number(pkg.baseCostUsd),
      gameMarginPct: Number(pkg.game.profitMarginPct),
      packageMarginPct: pkg.profitMarginPct ? Number(pkg.profitMarginPct) : null,
      discountPct: couponDiscountPct,
      regionalPrices: (pkg.regionalPrices as Record<string, number>) ?? null,
      countryCode: input.countryCode,
      quantity: input.quantity,
      exchangeRateToUsd: Number(currency.rateToUsd),
      currencyDecimals: currency.decimals,
    });

    // 6. Crypto network validation & wallet lookup BEFORE creating order
    const isCrypto =
      input.paymentMethod === "USDT_CRYPTO" || input.paymentMethod === "USDC_CRYPTO";
    let cryptoWallet: { address: string; minConfirmations: number } | null = null;
    let cryptoCurrency: CryptoCurrency | null = null;

    if (isCrypto) {
      cryptoCurrency = input.paymentMethod === "USDT_CRYPTO" ? "USDT" : "USDC";
      if (!input.cryptoNetwork) {
        return NextResponse.json({ error: "cryptoNetwork is required for crypto payments" }, { status: 400 });
      }
      if (!isCurrencyNetworkSupported(cryptoCurrency, input.cryptoNetwork)) {
        return NextResponse.json(
          { error: `${cryptoCurrency} is not supported on ${input.cryptoNetwork}` },
          { status: 400 }
        );
      }

      const walletRow = await prisma.cryptoWalletAddress.findFirst({
        where: {
          currency: cryptoCurrency,
          network: input.cryptoNetwork,
          isActive: true,
        },
      });
      if (!walletRow) {
        return NextResponse.json(
          { error: `No active deposit wallet configured by admin for ${cryptoCurrency} (${input.cryptoNetwork})` },
          { status: 400 }
        );
      }
      cryptoWallet = { address: walletRow.address, minConfirmations: walletRow.minConfirmations };
    }

    if (input.paymentMethod === "INTERNAL_WALLET" && !session) {
      return NextResponse.json({ error: "Sign in required to pay with Internal Wallet" }, { status: 401 });
    }

    const orderNumber = `EDL-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const expiryMinutes = Number(process.env.CRYPTO_PAYMENT_EXPIRY_MINUTES ?? 20);
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    const initialPaymentStatus: PaymentStatus = isCrypto
      ? PaymentStatus.AWAITING_BLOCKCHAIN
      : PaymentStatus.UNPAID;

    const order = await prisma.order.create({
      data: {
        orderNumber,
        idempotencyKey: input.idempotencyKey,
        userId: session?.userId,
        guestEmail: input.guestEmail,
        gameId: pkg.gameId,
        serverId: input.serverId || null,
        packageId: pkg.id,
        playerId: input.playerId.trim(),
        quantity: input.quantity,
        countryCode: input.countryCode,
        currencyCode: currency.code,
        exchangeRateSnapshot: currency.rateToUsd,
        subtotalUsd: pricing.subtotalUsd,
        discountUsd: pricing.discountUsd,
        totalUsd: pricing.totalUsd,
        totalInCurrency: pricing.totalInCurrency,
        couponCode: input.couponCode?.trim().toUpperCase(),
        paymentMethod: input.paymentMethod,
        paymentStatus: initialPaymentStatus,
        expiresAt,
        events: {
          create: {
            stage: "ORDER_CREATED",
            message: `Order created (${pricing.totalInCurrency} ${currency.code} @ FX ${currency.rateToUsd}).`,
          },
        },
      },
    });

    // 7. Handle payment method specific flows
    if (isCrypto && cryptoWallet && cryptoCurrency && input.cryptoNetwork) {
      // Unique micro-amount suffix helps distinguish concurrent orders on shared addresses
      const microSuffix = (Math.floor(Math.random() * 89) + 10) / 10000;
      const expectedCryptoAmount = Number((pricing.totalUsd + microSuffix).toFixed(4));
      const qrPayload = buildCryptoQrPayload({
        currency: cryptoCurrency,
        network: input.cryptoNetwork,
        address: cryptoWallet.address,
        amount: expectedCryptoAmount,
      });
      const qrDataUrl = await QRCode.toDataURL(qrPayload);

      const cryptoReq = await prisma.cryptoPaymentRequest.create({
        data: {
          orderId: order.id,
          currency: cryptoCurrency,
          network: input.cryptoNetwork,
          depositAddress: cryptoWallet.address,
          expectedAmount: expectedCryptoAmount,
          requiredConfirmations: cryptoWallet.minConfirmations,
          qrPayload,
          expiresAt,
        },
      });

      return NextResponse.json(
        { order, cryptoRequest: cryptoReq, qrDataUrl },
        { status: 201 }
      );
    }

    if (input.paymentMethod === "INTERNAL_WALLET" && session) {
      await debitWallet({
        userId: session.userId,
        amountUsd: pricing.totalUsd,
        type: LedgerEntryType.PURCHASE,
        referenceId: order.orderNumber,
        description: `Order ${order.orderNumber} (${pkg.game.nameEn} - ${pkg.nameEn})`,
      });

      await prisma.order.update({
        where: { id: order.id },
        data: { paymentStatus: PaymentStatus.PAID, paidAt: new Date() },
      });

      await triggerOrderFulfillment(order.id);
      const updated = await prisma.order.findUnique({ where: { id: order.id } });
      return NextResponse.json({ order: updated }, { status: 201 });
    }

    return NextResponse.json(
      { order, paymentInstructions: pmConfig },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to create order" },
      { status: 500 }
    );
  }
}
