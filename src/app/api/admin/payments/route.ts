import { NextRequest, NextResponse } from "next/server";
import { CryptoCurrency, CryptoNetwork, PaymentMethodCode } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/auth/jwt";
import { hasPermission } from "@/lib/auth/rbac";
import { isCurrencyNetworkSupported } from "@/server/payments/crypto-networks";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "VIEW_STATS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [paymentMethods, cryptoWallets, currencies] = await Promise.all([
    prisma.paymentMethodConfig.findMany({ orderBy: { code: "asc" } }),
    prisma.cryptoWalletAddress.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.currency.findMany({ orderBy: { code: "asc" } }),
  ]);

  return NextResponse.json({ paymentMethods, cryptoWallets, currencies });
}

const walletSchema = z.object({
  currency: z.nativeEnum(CryptoCurrency),
  network: z.nativeEnum(CryptoNetwork),
  address: z.string().min(20).max(128),
  label: z.string().min(2).max(80),
  minConfirmations: z.number().int().min(1).max(100).default(15),
});

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "MANAGE_CRYPTO_WALLETS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  if (body.type === "CRYPTO_WALLET") {
    const parsed = walletSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid wallet address payload" }, { status: 400 });
    }
    if (!isCurrencyNetworkSupported(parsed.data.currency, parsed.data.network)) {
      return NextResponse.json(
        { error: `${parsed.data.currency} is not supported on ${parsed.data.network}` },
        { status: 400 }
      );
    }

    const wallet = await prisma.cryptoWalletAddress.create({ data: parsed.data });
    await prisma.auditLog.create({
      data: {
        actorId: session.userId,
        action: "ADD_CRYPTO_WALLET",
        entity: "CryptoWalletAddress",
        entityId: wallet.id,
        details: { currency: wallet.currency, network: wallet.network },
      },
    });
    return NextResponse.json({ wallet }, { status: 201 });
  }

  if (body.type === "PAYMENT_METHOD") {
    const code = body.code as PaymentMethodCode;
    const updated = await prisma.paymentMethodConfig.update({
      where: { code },
      data: {
        isEnabled: Boolean(body.isEnabled),
        accountDetails: body.accountDetails ?? undefined,
      },
    });
    return NextResponse.json({ paymentMethod: updated });
  }

  if (body.type === "CURRENCY_RATE") {
    const updated = await prisma.currency.update({
      where: { code: String(body.code) },
      data: { rateToUsd: Number(body.rateToUsd) },
    });
    return NextResponse.json({ currency: updated });
  }

  return NextResponse.json({ error: "Unknown update type" }, { status: 400 });
}
