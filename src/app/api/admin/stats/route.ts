import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import QRCode from "qrcode";
import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/auth/jwt";
import { hasPermission, generateTotpSetup, verifyTotpCode } from "@/lib/auth/rbac";
import { encryptSensitive } from "@/lib/crypto/encryption";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "VIEW_STATS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const now = Date.now();
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

  const [
    totalCustomers,
    totalOrders,
    completedOrders,
    pendingOrders,
    failedOrders,
    paidOrders,
    dailyPaid,
    weeklyPaid,
    monthlyPaid,
    revenueByCurrency,
    revenueByMethod,
    currentUser,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.order.count(),
    prisma.order.count({ where: { fulfillmentStatus: "COMPLETED" } }),
    prisma.order.count({
      where: { fulfillmentStatus: { in: ["PENDING", "PROCESSING", "MANUAL_REVIEW"] } },
    }),
    prisma.order.count({ where: { fulfillmentStatus: "FAILED" } }),
    prisma.order.aggregate({
      where: { paymentStatus: { in: ["PAID", "OVERPAID"] } },
      _sum: { totalUsd: true, subtotalUsd: true },
    }),
    prisma.order.aggregate({
      where: { paymentStatus: { in: ["PAID", "OVERPAID"] }, createdAt: { gte: dayAgo } },
      _sum: { totalUsd: true },
      _count: true,
    }),
    prisma.order.aggregate({
      where: { paymentStatus: { in: ["PAID", "OVERPAID"] }, createdAt: { gte: weekAgo } },
      _sum: { totalUsd: true },
      _count: true,
    }),
    prisma.order.aggregate({
      where: { paymentStatus: { in: ["PAID", "OVERPAID"] }, createdAt: { gte: monthAgo } },
      _sum: { totalUsd: true },
      _count: true,
    }),
    prisma.order.groupBy({
      by: ["currencyCode"],
      where: { paymentStatus: { in: ["PAID", "OVERPAID"] } },
      _sum: { totalInCurrency: true, totalUsd: true },
      _count: true,
    }),
    prisma.order.groupBy({
      by: ["paymentMethod"],
      where: { paymentStatus: { in: ["PAID", "OVERPAID"] } },
      _sum: { totalUsd: true },
      _count: true,
    }),
    prisma.user.findUnique({
      where: { id: session.userId },
      select: { email: true, twoFactorEnabled: true },
    }),
  ]);

  const totalSalesUsd = Number(paidOrders._sum.totalUsd ?? 0);
  const estimatedNetProfitUsd = Number((totalSalesUsd * 0.08).toFixed(2));

  return NextResponse.json({
    stats: {
      totalSalesUsd,
      estimatedNetProfitUsd,
      totalCustomers,
      totalOrders,
      completedOrders,
      dailySalesUsd: Number(dailyPaid._sum.totalUsd ?? 0),
      dailyOrders: dailyPaid._count,
      weeklySalesUsd: Number(weeklyPaid._sum.totalUsd ?? 0),
      weeklyOrders: weeklyPaid._count,
      monthlySalesUsd: Number(monthlyPaid._sum.totalUsd ?? 0),
      monthlyOrders: monthlyPaid._count,
      pendingOrders,
      failedOrders,
      revenueByCurrency,
      revenueByMethod,
    },
    security: {
      email: currentUser?.email ?? session.email,
      twoFactorEnabled: Boolean(currentUser?.twoFactorEnabled),
    },
  });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "VIEW_STATS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  if (body.action === "CHANGE_PASSWORD") {
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");
    if (newPassword.length < 8) {
      return NextResponse.json({ error: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل" }, { status: 400 });
    }
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "كلمة المرور الحالية غير صحيحة" }, { status: 400 });
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    await prisma.auditLog.create({
      data: { actorId: user.id, action: "CHANGE_ADMIN_PASSWORD", entity: "User", entityId: user.id },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "INIT_2FA") {
    const { secret, otpauthUrl } = generateTotpSetup(user.email);
    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorSecretEnc: encryptSensitive(secret), twoFactorEnabled: false },
    });
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl);
    return NextResponse.json({ ok: true, secret, qrDataUrl });
  }

  if (body.action === "ENABLE_2FA") {
    const totpCode = String(body.totpCode || "").trim();
    if (!user.twoFactorSecretEnc || !verifyTotpCode(user.twoFactorSecretEnc, totpCode)) {
      return NextResponse.json({ error: "رمز التحقق غير صحيح" }, { status: 400 });
    }
    await prisma.user.update({ where: { id: user.id }, data: { twoFactorEnabled: true } });
    await prisma.auditLog.create({
      data: { actorId: user.id, action: "ENABLE_2FA", entity: "User", entityId: user.id },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "DISABLE_2FA") {
    const currentPassword = String(body.currentPassword || "");
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "كلمة المرور غير صحيحة" }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: false, twoFactorSecretEnc: null },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
