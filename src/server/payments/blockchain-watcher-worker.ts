import { prisma } from "@/lib/db";
import { verifyAndConfirmCryptoPayment } from "./blockchain-watcher";

const POLL_INTERVAL_MS = 15_000;

async function runSweep() {
  const now = new Date();

  // 1. Expire overdue AWAITING_PAYMENT requests
  await prisma.cryptoPaymentRequest.updateMany({
    where: {
      status: "AWAITING_PAYMENT",
      expiresAt: { lt: now },
    },
    data: { status: "EXPIRED" },
  });

  // 2. Re-check DETECTED requests awaiting more confirmations
  const pending = await prisma.cryptoPaymentRequest.findMany({
    where: {
      status: "DETECTED",
      txId: { not: null },
    },
    include: { order: true },
    take: 50,
  });

  for (const req of pending) {
    if (!req.txId) continue;
    await verifyAndConfirmCryptoPayment({
      orderNumber: req.order.orderNumber,
      txId: req.txId,
    });
  }
}

async function main() {
  console.log("[blockchain-watcher] Worker started (read-only verification mode).");
  while (true) {
    try {
      await runSweep();
    } catch (err) {
      console.error("[blockchain-watcher] Sweep error:", err);
    }
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
}

main();
