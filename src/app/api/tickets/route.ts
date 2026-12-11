import { NextRequest, NextResponse } from "next/server";
import { TicketStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/auth/jwt";
import { isStaffRole } from "@/lib/auth/rbac";

const ticketSchema = z.object({
  email: z.string().email(),
  orderNo: z.string().optional(),
  subject: z.string().min(4).max(150),
  message: z.string().min(10).max(2000),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isStaff = isStaffRole(session.role);
  const tickets = await prisma.supportTicket.findMany({
    where: isStaff ? undefined : { userId: session.userId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ tickets });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  const body = await req.json();
  const parsed = ticketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid ticket data" }, { status: 400 });
  }

  const ticket = await prisma.supportTicket.create({
    data: {
      userId: session?.userId,
      email: parsed.data.email,
      orderNo: parsed.data.orderNo,
      subject: parsed.data.subject,
      messages: {
        create: {
          senderRole: "CUSTOMER",
          body: parsed.data.message,
        },
      },
    },
    include: { messages: true },
  });

  return NextResponse.json({ ticket }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !isStaffRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const ticketId = String(body.ticketId || "");
  const reply = String(body.reply || "").trim();
  const status = body.status as TicketStatus | undefined;

  if (!ticketId) {
    return NextResponse.json({ error: "ticketId required" }, { status: 400 });
  }

  if (reply) {
    await prisma.ticketMessage.create({
      data: {
        ticketId,
        senderRole: session.role,
        body: reply,
      },
    });
  }

  const updated = await prisma.supportTicket.update({
    where: { id: ticketId },
    data: {
      status: status || (reply ? "IN_PROGRESS" : undefined),
    },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });

  return NextResponse.json({ ticket: updated });
}
