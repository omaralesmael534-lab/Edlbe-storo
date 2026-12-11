import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: { orderNumber: string } }
) {
  const order = await prisma.order.findUnique({
    where: { orderNumber: params.orderNumber },
    include: {
      game: true,
      server: true,
      package: true,
      events: { orderBy: { createdAt: "asc" } },
      cryptoRequest: true,
      manualProof: true,
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  const paymentConfig = await prisma.paymentMethodConfig.findUnique({
    where: { code: order.paymentMethod },
  });

  let qrDataUrl: string | null = null;
  if (order.cryptoRequest?.qrPayload) {
    qrDataUrl = await QRCode.toDataURL(order.cryptoRequest.qrPayload);
  }

  return NextResponse.json({ order, paymentConfig, qrDataUrl });
}
