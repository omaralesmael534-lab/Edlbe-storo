import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const currencies = await prisma.currency.findMany({
    where: { isActive: true },
    orderBy: { code: "asc" },
  });
  return NextResponse.json({ currencies });
}
