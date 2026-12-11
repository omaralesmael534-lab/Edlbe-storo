import { prisma } from "../../src/lib/db";
import { verifyAndConfirmCryptoPayment } from "../../src/server/payments/blockchain-watcher";

export default async function handler() {
  const now = new Date();

  await prisma.cryptoPaymentRequest.updateMany({
    where: {
      status: "AWAITING_PAYMENT",
      expiresAt: { lt: now },
    },
    data: { status: "EXPIRED" },
  });

  const pending = await prisma.cryptoPaymentRequest.findMany({
    where: {
      status: "DETECTED",
      txId: { not: null },
    },
    include: { order: true },
    take: 25,
  });

  for (const req of pending) {
    if (!req.txId) continue;
    await verifyAndConfirmCryptoPayment({
      orderNumber: req.order.orderNumber,
      txId: req.txId,
    });
  }

  return new Response(JSON.stringify({ swept: pending.length }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
