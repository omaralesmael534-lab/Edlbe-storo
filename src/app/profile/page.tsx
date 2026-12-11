"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Award, Coins, Copy, LogOut, ShoppingBag, Wallet } from "lucide-react";

export default function ProfilePage() {
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [wallet, setWallet] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [unauth, setUnauth] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/orders").then((r) => (r.status === 401 ? null : r.json())),
      fetch("/api/wallet").then((r) => (r.status === 401 ? null : r.json())),
    ])
      .then(([oData, wData]) => {
        if (!oData && !wData) {
          setUnauth(true);
          return;
        }
        setOrders(oData?.orders || []);
        setWallet(wData?.wallet || null);
        setUser(wData?.user || null);
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  if (unauth) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <p className="text-slate-300">يرجى تسجيل الدخول لعرض الملف الشخصي وسجل المشتريات.</p>
        <Link href="/login" className="inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white">
          تسجيل الدخول
        </Link>
      </div>
    );
  }

  const refLink =
    typeof window !== "undefined" && user?.referralCode
      ? `${window.location.origin}/register?ref=${user.referralCode}`
      : "";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black text-white">حسابي وسجل المشتريات</h1>
        <div className="flex items-center gap-2">
          <Link href="/wallet" className="rounded-xl bg-blue-600/25 border border-blue-400/40 px-4 py-2 text-xs font-bold text-blue-200">
            المحفظة ونقاط الولاء
          </Link>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" /> خروج
          </button>
        </div>
      </div>

      {/* Account Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="luxury-glass rounded-2xl p-5 space-y-1">
          <p className="text-xs text-slate-400 flex items-center gap-1.5"><Wallet className="h-4 w-4 text-sky-400" /> رصيد المحفظة</p>
          <p className="text-2xl font-black text-sky-400">${Number(wallet?.balanceUsd ?? 0).toFixed(2)}</p>
        </div>
        <div className="luxury-glass rounded-2xl p-5 space-y-1">
          <p className="text-xs text-slate-400 flex items-center gap-1.5"><Coins className="h-4 w-4 text-amber-400" /> نقاط الولاء</p>
          <p className="text-2xl font-black text-amber-400">{user?.loyaltyPoints ?? 0} نقطة</p>
        </div>
        <div className="luxury-glass rounded-2xl p-5 space-y-1">
          <p className="text-xs text-slate-400 flex items-center gap-1.5"><Award className="h-4 w-4 text-emerald-400" /> مستوى العضوية (VIP)</p>
          <p className="text-2xl font-black text-emerald-400">{user?.vipTier ?? "BRONZE"}</p>
        </div>
      </div>

      {/* Referral Program */}
      {user?.referralCode && (
        <div className="luxury-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-white">برنامج إحالة الأصدقاء</p>
            <p className="text-xs text-slate-400">شارك رابط الدعوة الخاص بك واكسب مكافآت عند تسجيل أصدقائك</p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-xs">
            <span className="font-mono text-sky-300 truncate max-w-[220px] sm:max-w-xs">{refLink || user.referralCode}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(refLink || user.referralCode);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="text-amber-400 shrink-0"
            >
              <Copy className="h-4 w-4" />
            </button>
            {copied && <span className="text-emerald-400 font-bold">تم النسخ!</span>}
          </div>
        </div>
      )}

      {/* Orders List */}
      <div className="luxury-glass rounded-2xl p-6 space-y-3">
        <h2 className="font-bold text-white flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-sky-400" /> سجل الطلبات ({orders.length})
        </h2>
        {orders.length === 0 ? (
          <p className="text-xs text-slate-400">لا توجد طلبات سابقة حتى الآن.</p>
        ) : (
          orders.map((o) => (
            <Link
              key={o.id}
              href={`/orders/${o.orderNumber}`}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3 text-xs hover:border-sky-400/50 transition"
            >
              <div>
                <p className="font-bold text-white">{o.orderNumber} — {o.game?.nameAr}</p>
                <p className="text-slate-400">{o.package?.nameEn} • ID: {o.playerId}</p>
              </div>
              <div className="text-end">
                <p className="font-bold text-amber-400">${Number(o.totalUsd).toFixed(2)}</p>
                <p className="text-sky-400">{o.fulfillmentStatus}</p>
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
