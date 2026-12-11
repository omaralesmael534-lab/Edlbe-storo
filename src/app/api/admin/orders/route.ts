import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/auth/jwt";
import { hasPermission } from "@/lib/auth/rbac";
import { reviewSyrianPaymentProof } from "@/server/payments/syrian-payments";
import { triggerOrderFulfillment } from "@/server/fulfillment/router";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "MANAGE_ORDERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const orders = await prisma.order.findMany({
    include: {
      game: true,
      package: true,
      server: true,
      manualProof: true,
      cryptoRequest: true,
      events: { orderBy: { createdAt: "desc" }, take: 5 },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ orders });
}

const actionSchema = z.object({
  action: z.enum(["APPROVE_PROOF", "REJECT_PROOF", "RETRY_FULFILLMENT", "COMPLETE_MANUAL"]),
  proofId: z.string().optional(),
  orderId: z.string().optional(),
  note: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "MANAGE_ORDERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid admin order action" }, { status: 400 });
  }

  const { action, proofId, orderId, note } = parsed.data;

  if ((action === "APPROVE_PROOF" || action === "REJECT_PROOF") && proofId) {
    if (!hasPermission(session.role, "APPROVE_SYRIAN_PAYMENTS")) {
      return NextResponse.json({ error: "Missing finance approval permission" }, { status: 403 });
    }
    const result = await reviewSyrianPaymentProof({
      proofId,
      reviewerId: session.userId,
      decision: action === "APPROVE_PROOF" ? "APPROVED" : "REJECTED",
      note,
    });
    return NextResponse.json({ result });
  }

  if (action === "RETRY_FULFILLMENT" && orderId) {
    const result = await triggerOrderFulfillment(orderId);
    return NextResponse.json({ result });
  }

  if (action === "COMPLETE_MANUAL" && orderId) {
    const order = await prisma.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: "PAID",
        fulfillmentStatus: "COMPLETED",
        completedAt: new Date(),
        ...(note ? { supplierOrderId: note.slice(0, 120) } : {}),
      },
    });
    await prisma.orderEvent.create({
      data: {
        orderId: order.id,
        stage: "COMPLETED_MANUALLY",
        message: note ? `Manual completion: ${note}` : "Completed manually by admin",
      },
    });
    await prisma.auditLog.create({
      data: {
        actorId: session.userId,
        action: "COMPLETE_ORDER_MANUAL",
        entity: "Order",
        entityId: order.id,
        details: { note: note || "" },
      },
    });
    return NextResponse.json({ ok: true, order });
  }

  return NextResponse.json({ error: "Missing required ID for action" }, { status: 400 });
}
