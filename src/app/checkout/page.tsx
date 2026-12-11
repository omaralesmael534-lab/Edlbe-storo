"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/layout/StoreProvider";

const SYRIAN_METHODS = [
  { code: "SHAM_CASH", label: "شام كاش (Sham Cash)" },
  { code: "SYRIATEL_CASH", label: "سيريتل كاش (Syriatel Cash)" },
  { code: "MTN_CASH", label: "MTN كاش" },
  { code: "BANK_TRANSFER", label: "التحويل المصرفي" },
  { code: "SYRIAN_EWALLET", label: "محافظ إلكترونية سورية" },
];

const CRYPTO_METHODS = [
  { code: "USDT_CRYPTO", label: "USDT (تحقق بلوكشين مباشر)", networks: ["TRC20", "ERC20", "BEP20", "POLYGON", "SOLANA"] },
  { code: "USDC_CRYPTO", label: "USDC (تحقق بلوكشين مباشر)", networks: ["BEP20", "ERC20", "SOLANA", "POLYGON"] },
];

export default function CheckoutPage() {
  const { cart, currency, country, formatPrice, clearCart } = useStore();
  const router = useRouter();
  const [paymentMethod, setPaymentMethod] = useState("USDT_CRYPTO");
  const [cryptoNetwork, setCryptoNetwork] = useState("TRC20");
  const [couponCode, setCouponCode] = useState("");
  const [couponResult, setCouponResult] = useState<{ valid: boolean; discountPct?: number; discountUsd?: number; finalTotalUsd?: number; error?: string } | null>(null);
  const [guestEmail, setGuestEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const firstItem = cart[0];
  const subtotalUsd = cart.reduce((acc, i) => acc + i.priceUsd * i.quantity, 0);
  const finalUsd = couponResult?.valid && couponResult.finalTotalUsd ? couponResult.finalTotalUsd : subtotalUsd;

  const handleValidateCoupon = async () => {
    if (!couponCode.trim()) return;
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode.trim(), subtotalUsd }),
    });
    const data = await res.json();
    setCouponResult(data);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstItem) return;
    setLoading(true);
    setError("");

    try {
      const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          packageId: firstItem.packageId,
          serverId: firstItem.serverId,
          playerId: firstItem.playerId,
          quantity: firstItem.quantity,
          countryCode: country,
          currencyCode: currency,
          paymentMethod,
          cryptoNetwork: paymentMethod.includes("CRYPTO") ? cryptoNetwork : undefined,
          couponCode: couponCode.trim() || undefined,
          guestEmail: guestEmail.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "تعذر إنشاء الطلب");
        setLoading(false);
        return;
      }
      clearCart();
      router.push(`/orders/${data.order.orderNumber}`);
    } catch {
      setError("حدث خطأ في الاتصال");
      setLoading(false);
    }
  };

  if (!firstItem) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-slate-400">
        لا توجد منتجات في السلة لإتمام الدفع.
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <h1 className="text-3xl font-black text-white">إتمام الدفع</h1>

      <div className="luxury-glass rounded-2xl p-6 space-y-3">
        <h2 className="font-bold text-white">ملخص الطلب</h2>
        <div className="flex justify-between text-sm text-slate-300">
          <span>{firstItem.gameName} — {firstItem.packageName} (×{firstItem.quantity})</span>
          <span className="font-bold text-slate-200">{formatPrice(subtotalUsd)}</span>
        </div>
        {couponResult?.valid && (
          <div className="flex justify-between text-xs text-emerald-400 font-bold">
            <span>خصم الكوبون ({couponResult.discountPct}%)</span>
            <span>-{formatPrice(couponResult.discountUsd || 0)}</span>
          </div>
        )}
        <div className="flex justify-between text-base font-black text-amber-400 pt-2 border-t border-white/10">
          <span>الإجمالي النهائي</span>
          <span>{formatPrice(finalUsd)}</span>
        </div>
        <p className="text-xs text-slate-400">Player ID: {firstItem.playerId} {firstItem.serverName ? `• ${firstItem.serverName}` : ""}</p>
      </div>

      <div className="luxury-glass rounded-2xl p-6 space-y-4">
        <h2 className="font-bold text-white">اختر وسيلة الدفع</h2>

        <div className="space-y-2">
          <p className="text-xs font-bold text-sky-400">العملات الرقمية (مباشر إلى محفظة المتجر)</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {CRYPTO_METHODS.map((m) => (
              <button
                key={m.code}
                type="button"
                onClick={() => {
                  setPaymentMethod(m.code);
                  setCryptoNetwork(m.networks[0]);
                }}
                className={`rounded-xl border p-3 text-start text-sm font-bold transition ${
                  paymentMethod === m.code
                    ? "border-sky-400 bg-blue-600/20 text-white"
                    : "border-white/10 bg-white/5 text-slate-300"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {paymentMethod.includes("CRYPTO") && (
            <div className="pt-2">
              <label className="block text-xs text-slate-400 mb-1">الشبكة (Network)</label>
              <select
                value={cryptoNetwork}
                onChange={(e) => setCryptoNetwork(e.target.value)}
                className="w-full rounded-xl border border-blue-500/30 bg-black/50 px-3 py-2 text-sm text-white"
              >
                {(CRYPTO_METHODS.find((c) => c.code === paymentMethod)?.networks || []).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-3 border-t border-white/10">
          <p className="text-xs font-bold text-amber-400">وسائل الدفع السورية والمحلية</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {SYRIAN_METHODS.map((m) => (
              <button
                key={m.code}
                type="button"
                onClick={() => setPaymentMethod(m.code)}
                className={`rounded-xl border p-3 text-start text-sm font-bold transition ${
                  paymentMethod === m.code
                    ? "border-amber-400 bg-amber-500/15 text-white"
                    : "border-white/10 bg-white/5 text-slate-300"
                }`}
              >
                {m.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPaymentMethod("INTERNAL_WALLET")}
              className={`rounded-xl border p-3 text-start text-sm font-bold transition ${
                paymentMethod === "INTERNAL_WALLET"
                  ? "border-blue-400 bg-blue-600/20 text-white"
                  : "border-white/10 bg-white/5 text-slate-300"
              }`}
            >
              المحفظة الداخلية في edlbe-store
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 pt-3 border-t border-white/10">
          <div className="space-y-1.5">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="كود خصم (اختياري)"
                value={couponCode}
                onChange={(e) => {
                  setCouponCode(e.target.value);
                  setCouponResult(null);
                }}
                className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 text-sm text-white"
              />
              <button
                type="button"
                onClick={handleValidateCoupon}
                className="rounded-xl border border-sky-400/40 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/25"
              >
                تطبيق
              </button>
            </div>
            {couponResult && !couponResult.valid && (
              <p className="text-xs text-rose-400 font-semibold">{couponResult.error}</p>
            )}
          </div>
          <input
            type="email"
            placeholder="البريد الإلكتروني للإشعارات (اختياري)"
            value={guestEmail}
            onChange={(e) => setGuestEmail(e.target.value)}
            className="rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 text-sm text-white h-fit"
          />
        </div>
      </div>

      {error && <p className="text-sm font-bold text-rose-400">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 py-3.5 text-base font-black text-white shadow-neon-blue disabled:opacity-50"
      >
        {loading ? "جاري إنشاء الطلب..." : `تأكيد وإنشاء الطلب (${formatPrice(finalUsd)})`}
      </button>
    </form>
  );
}
