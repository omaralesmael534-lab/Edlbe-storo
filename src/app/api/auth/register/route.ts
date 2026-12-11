import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { signSessionToken, getSessionCookieName } from "@/lib/auth/jwt";
import { checkRateLimit } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  phone: z.string().optional(),
  referralCode: z.string().optional(),
  marketingOptIn: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || "local";
  const rl = checkRateLimit(`reg:${ip}`, 10, 300);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid registration input", details: parsed.error.flatten() }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    let referredById: string | undefined;
    if (parsed.data.referralCode) {
      const refUser = await prisma.user.findUnique({
        where: { referralCode: parsed.data.referralCode.trim().toUpperCase() },
      });
      referredById = refUser?.id;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const myRefCode = "EDLBE-" + crypto.randomBytes(3).toString("hex").toUpperCase();

    const user = await prisma.user.create({
      data: {
        email,
        name: parsed.data.name.trim(),
        phone: parsed.data.phone,
        passwordHash,
        referralCode: myRefCode,
        referredById,
        marketingOptIn: parsed.data.marketingOptIn ?? false,
        wallet: { create: { balanceUsd: 0 } },
      },
    });

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    const res = NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role, referralCode: user.referralCode },
    }, { status: 201 });

    res.cookies.set(getSessionCookieName(), token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
