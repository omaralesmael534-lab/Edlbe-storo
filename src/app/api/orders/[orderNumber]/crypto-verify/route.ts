import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyAndConfirmCryptoPayment } from "@/server/payments/blockchain-watcher";

const verifySchema = z.object({
  txId: z.string().min(16).max(160),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { orderNumber: string } }
) {
  const body = await req.json();
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid TXID format" }, { status: 400 });
  }

  const result = await verifyAndConfirmCryptoPayment({
    orderNumber: params.orderNumber,
    txId: parsed.data.txId,
  });

  return NextResponse.json(result, { status: result.ok ? 200 : 202 });
}
