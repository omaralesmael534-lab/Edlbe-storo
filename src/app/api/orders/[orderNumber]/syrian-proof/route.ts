import { NextRequest, NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";

const proofSchema = z.object({
  senderAccount: z.string().min(3).max(100),
  referenceNo: z.string().min(3).max(100),
  receiptUrl: z.string().min(5).max(350_000),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { orderNumber: string } }
) {
  const body = await req.json();
  const parsed = proofSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "يرجى إدخال رقم المرسل ورقم العملية وإرفاق الإيصال" }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber: params.orderNumber },
    include: { manualProof: true },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  if (order.manualProof) {
    return NextResponse.json({ error: "تم إرسال إثبات الدفع مسبقاً لهذا الطلب" }, { status: 409 });
  }

  const [proof] = await prisma.$transaction([
    prisma.manualPaymentProof.create({
      data: {
        orderId: order.id,
        methodCode: order.paymentMethod,
        senderAccount: parsed.data.senderAccount.trim(),
        referenceNo: parsed.data.referenceNo.trim(),
        receiptUrl: parsed.data.receiptUrl.trim(),
      },
    }),
    prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: PaymentStatus.PENDING_REVIEW },
    }),
    prisma.orderEvent.create({
      data: {
        orderId: order.id,
        stage: "SYRIAN_PROOF_UPLOADED",
        message: `Receipt uploaded (Ref: ${parsed.data.referenceNo}). Awaiting admin verification.`,
      },
    }),
  ]);

  return NextResponse.json({ proof }, { status: 201 });
}
