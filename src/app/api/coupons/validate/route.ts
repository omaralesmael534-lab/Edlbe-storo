import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const code = String(body.code || "").trim().toUpperCase();
    const subtotalUsd = Number(body.subtotalUsd || 0);

    if (!code) {
      return NextResponse.json({ valid: false, error: "أدخل كود الخصم" }, { status: 400 });
    }

    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive) {
      return NextResponse.json({ valid: false, error: "كود الخصم غير صالح أو غير مفعل" }, { status: 404 });
    }
    if (coupon.expiresAt < new Date()) {
      return NextResponse.json({ valid: false, error: "انتهت صلاحية كود الخصم" }, { status: 400 });
    }
    if (coupon.usedCount >= coupon.maxUses) {
      return NextResponse.json({ valid: false, error: "تم استنفاد عدد استخدامات هذا الكوبون" }, { status: 400 });
    }
    if (subtotalUsd < Number(coupon.minOrderUsd)) {
      return NextResponse.json(
        { valid: false, error: `الحد الأدنى للطلب لاستخدام هذا الكوبون هو $${Number(coupon.minOrderUsd).toFixed(2)}` },
        { status: 400 }
      );
    }

    const pct = Number(coupon.discountPct);
    let discountUsd = Number(((subtotalUsd * pct) / 100).toFixed(2));
    if (coupon.maxDiscountUsd && discountUsd > Number(coupon.maxDiscountUsd)) {
      discountUsd = Number(coupon.maxDiscountUsd);
    }
    const finalTotalUsd = Math.max(0.01, Number((subtotalUsd - discountUsd).toFixed(2)));

    return NextResponse.json({
      valid: true,
      code: coupon.code,
      discountPct: pct,
      discountUsd,
      finalTotalUsd,
    });
  } catch {
    return NextResponse.json({ valid: false, error: "تعذر التحقق من الكوبون" }, { status: 500 });
  }
}
