import { NextRequest, NextResponse } from "next/server";
import { FulfillmentStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { decryptSensitive } from "@/lib/crypto/encryption";
import { verifyHmacWebhook } from "@/lib/security/rate-limit";

export async function POST(
  req: NextRequest,
  { params }: { params: { provider: string } }
) {
  const rawBody = await req.text();
  const supplier = await prisma.supplier.findUnique({
    where: { name: params.provider },
  });

  if (!supplier || !supplier.webhookSecretEnc) {
    return NextResponse.json({ error: "Unknown or unconfigured provider" }, { status: 404 });
  }

  const secret = decryptSensitive(supplier.webhookSecretEnc);
  const check = verifyHmacWebhook({
    rawBody,
    signatureHeader: req.headers.get("x-webhook-signature"),
    timestampHeader: req.headers.get("x-webhook-timestamp"),
    secret,
    toleranceSeconds: Number(process.env.SUPPLIER_WEBHOOK_TOLERANCE_SECONDS ?? 300),
  });

  if (!check.valid) {
    return NextResponse.json({ error: check.reason }, { status: 401 });
  }

  const payload = JSON.parse(rawBody);
  const orderNumber = String(payload?.referenceId || "");
  const status = String(payload?.status || "").toUpperCase();

  const order = await prisma.order.findUnique({ where: { orderNumber } });
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (status === "SUCCESS" || status === "COMPLETED") {
    await prisma.$transaction([
      prisma.order.update({
        where: { id: order.id },
        data: {
          fulfillmentStatus: FulfillmentStatus.COMPLETED,
          supplierTxId: payload.transactionId || order.supplierTxId,
          completedAt: new Date(),
        },
      }),
      prisma.orderEvent.create({
        data: {
          orderId: order.id,
          stage: "WEBHOOK_COMPLETED",
          message: `Supplier webhook confirmed completion (${supplier.name}).`,
        },
      }),
    ]);
  }

  return NextResponse.json({ received: true });
}
