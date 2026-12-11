import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/auth/jwt";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const wallet = await prisma.walletAccount.findUnique({
    where: { userId: session.userId },
    include: {
      ledger: {
        orderBy: { createdAt: "desc" },
        take: 50,
      },
    },
  });

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { loyaltyPoints: true, vipTier: true, referralCode: true },
  });

  return NextResponse.json({ wallet, user });
}
