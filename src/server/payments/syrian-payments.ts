import { PaymentStatus, ProofStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { triggerOrderFulfillment } from "../fulfillment/router";

export async function reviewSyrianPaymentProof(params: {
  proofId: string;
  reviewerId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
}) {
  const proof = await prisma.manualPaymentProof.findUnique({
    where: { id: params.proofId },
    include: { order: true },
  });

  if (!proof) {
    throw new Error("Payment proof not found");
  }
  if (proof.status !== ProofStatus.PENDING) {
    throw new Error("Payment proof has already been reviewed");
  }

  if (params.decision === "REJECTED") {
    await prisma.$transaction([
      prisma.manualPaymentProof.update({
        where: { id: proof.id },
        data: {
          status: ProofStatus.REJECTED,
          reviewedById: params.reviewerId,
          reviewedNote: params.note ?? "Rejected by finance admin",
          reviewedAt: new Date(),
        },
      }),
      prisma.order.update({
        where: { id: proof.orderId },
        data: { paymentStatus: PaymentStatus.FAILED },
      }),
      prisma.orderEvent.create({
        data: {
          orderId: proof.orderId,
          stage: "SYRIAN_PAYMENT_REJECTED",
          message: params.note ?? "Manual payment proof rejected.",
        },
      }),
      prisma.auditLog.create({
        data: {
          actorId: params.reviewerId,
          action: "REJECT_MANUAL_PAYMENT",
          entity: "ManualPaymentProof",
          entityId: proof.id,
          details: { orderNumber: proof.order.orderNumber, note: params.note },
        },
      }),
    ]);
    return { status: "REJECTED" as const };
  }

  // APPROVED: Mark order PAID and trigger automatic top-up
  await prisma.$transaction([
    prisma.manualPaymentProof.update({
      where: { id: proof.id },
      data: {
        status: ProofStatus.APPROVED,
        reviewedById: params.reviewerId,
        reviewedNote: params.note ?? "Verified and approved",
        reviewedAt: new Date(),
      },
    }),
    prisma.order.update({
      where: { id: proof.orderId },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paidAt: new Date(),
      },
    }),
    prisma.orderEvent.create({
      data: {
        orderId: proof.orderId,
        stage: "SYRIAN_PAYMENT_APPROVED",
        message: "Manual payment verified by admin. Starting automatic top-up.",
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: params.reviewerId,
        action: "APPROVE_MANUAL_PAYMENT",
        entity: "ManualPaymentProof",
        entityId: proof.id,
        details: { orderNumber: proof.order.orderNumber },
      },
    }),
  ]);

  await triggerOrderFulfillment(proof.orderId);
  return { status: "APPROVED" as const };
}
