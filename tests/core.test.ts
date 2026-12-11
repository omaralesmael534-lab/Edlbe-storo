import { describe, it, expect } from "vitest";
import crypto from "crypto";
import { calculatePackagePrice } from "../src/lib/currency/converter";
import { buildMooGoldHeaders } from "../src/server/fulfillment/moogold-adapter";
import { encryptSensitive, decryptSensitive } from "../src/lib/crypto/encryption";
import { verifyHmacWebhook, checkRateLimit } from "../src/lib/security/rate-limit";
import {
  isCurrencyNetworkSupported,
  evaluateTransferAmount,
  buildCryptoQrPayload,
} from "../src/server/payments/crypto-networks";

describe("edlbe-store Core Business & Security Tests", () => {
  it("calculates package price with profit margin, discount, and SYP FX snapshot", () => {
    const res = calculatePackagePrice({
      baseCostUsd: 10,
      gameMarginPct: 10,
      discountPct: 5,
      quantity: 2,
      exchangeRateToUsd: 14500,
      currencyDecimals: 0,
    });
    // 10 * 1.10 = 11.00/unit * 2 = 22.00; 5% discount = 1.10; totalUsd = 20.90
    expect(res.unitPriceUsd).toBe(11);
    expect(res.subtotalUsd).toBe(22);
    expect(res.discountUsd).toBe(1.1);
    expect(res.totalUsd).toBe(20.9);
    expect(res.totalInCurrency).toBe(303050);
  });

  it("enforces strict currency-to-network compatibility", () => {
    expect(isCurrencyNetworkSupported("USDT", "TRC20")).toBe(true);
    expect(isCurrencyNetworkSupported("USDT", "SOLANA")).toBe(true);
    expect(isCurrencyNetworkSupported("USDC", "ERC20")).toBe(true);
    expect(isCurrencyNetworkSupported("USDC", "TRC20")).toBe(false);
  });

  it("classifies on-chain transfer amounts (CONFIRMED, UNDERPAID, OVERPAID)", () => {
    expect(evaluateTransferAmount(10, 9.98, 0.5)).toBe("CONFIRMED");
    expect(evaluateTransferAmount(10, 9.5, 0.5)).toBe("UNDERPAID");
    expect(evaluateTransferAmount(10, 11.0, 0.5)).toBe("OVERPAID");
  });

  it("builds valid QR payloads for TRC20 and Solana", () => {
    expect(
      buildCryptoQrPayload({
        currency: "USDT",
        network: "TRC20",
        address: "TEkDTjGqgTJrxoXWQh5dccbjnu8DiAvpuv",
        amount: 10.5,
      })
    ).toBe("TEkDTjGqgTJrxoXWQh5dccbjnu8DiAvpuv");

    expect(
      buildCryptoQrPayload({
        currency: "USDC",
        network: "SOLANA",
        address: "So11111111111111111111111111111111111111112",
        amount: 5.25,
      })
    ).toBe("solana:So11111111111111111111111111111111111111112?amount=5.25");
  });

  it("encrypts and decrypts sensitive API keys with AES-256-GCM", () => {
    const secret = "supplier_live_key_123456";
    const enc = encryptSensitive(secret);
    expect(enc).not.toContain(secret);
    expect(decryptSensitive(enc)).toBe(secret);
  });

  it("verifies valid HMAC webhooks and rejects tampered or expired payloads", () => {
    const secret = "whsec_test_secret";
    const body = JSON.stringify({ referenceId: "EDL-123", status: "COMPLETED" });
    const ts = Math.floor(Date.now() / 1000).toString();
    const sig = crypto.createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");

    expect(
      verifyHmacWebhook({ rawBody: body, signatureHeader: sig, timestampHeader: ts, secret }).valid
    ).toBe(true);

    expect(
      verifyHmacWebhook({ rawBody: body + " ", signatureHeader: sig, timestampHeader: ts, secret }).valid
    ).toBe(false);

    const oldTs = (Math.floor(Date.now() / 1000) - 999).toString();
    expect(
      verifyHmacWebhook({ rawBody: body, signatureHeader: sig, timestampHeader: oldTs, secret }).valid
    ).toBe(false);
  });

  it("enforces sliding window rate limits", () => {
    const key = "test-bucket-" + Date.now();
    expect(checkRateLimit(key, 2, 60).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60).allowed).toBe(false);
  });

  it("builds MooGold Basic Auth and HMAC-SHA256 headers per official spec", () => {
    const payload = JSON.stringify({ path: "order/order_detail", order_id: "952305" });
    const headers = buildMooGoldHeaders({
      rawPayload: payload,
      path: "order/order_detail",
      partnerId: "ABC",
      secretKey: "DEF",
      timestamp: "1640855204",
    });
    expect(headers.Authorization).toBe("Basic QUJDOkRFRg==");
    expect(headers.timestamp).toBe("1640855204");
    const expectedHmac = crypto
      .createHmac("sha256", "DEF")
      .update(`${payload}1640855204order/order_detail`)
      .digest("hex");
    expect(headers.auth).toBe(expectedHmac);
  });
});
