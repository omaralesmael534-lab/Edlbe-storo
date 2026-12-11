"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Wallet, Award } from "lucide-react";

export default function WalletPage() {
  const [data, setData] = useState<any>(null);
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/wallet")
      .then((r) => {
        if (r.status === 401) {
          setUnauth(true);
          return null;
        }
        return r.json();
      })
      .then((d) => d && setData(d))
      .catch(() => {});
  }, []);

  if (unauth) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <p className="text-slate-300">يرجى تسجيل الدخول لعرض المحفظة الداخلية ونقاط الولاء.</p>
        <Link href="/login" className="inline-flex rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-bold text-white">
          تسجيل الدخول
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <h1 className="text-3xl font-black text-white">المحفظة الداخلية ونقاط الولاء</h1>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="luxury-glass rounded-2xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-sky-400 text-xs font-bold">
            <Wallet className="h-4 w-4" />
            الرصيد المتاح
          </div>
          <p className="text-3xl font-black text-white">
            ${Number(data?.wallet?.balanceUsd ?? 0).toFixed(2)}
          </p>
        </div>
        <div className="luxury-glass rounded-2xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-bold">
            <Award className="h-4 w-4" />
            نقاط الولاء والفئة
          </div>
          <p className="text-3xl font-black text-amber-400">
            {data?.user?.loyaltyPoints ?? 0} نقطة ({data?.user?.vipTier ?? "BRONZE"})
          </p>
        </div>
      </div>

      <div className="luxury-glass rounded-2xl p-6 space-y-3">
        <h2 className="font-bold text-white">السجل المالي (Ledger)</h2>
        {(!data?.wallet?.ledger || data.wallet.ledger.length === 0) ? (
          <p className="text-xs text-slate-400">لا توجد حركات مالية بعد.</p>
        ) : (
          <div className="space-y-2">
            {data.wallet.ledger.map((entry: any) => (
              <div key={entry.id} className="flex justify-between border-b border-white/10 pb-2 text-xs">
                <div>
                  <span className="font-bold text-white">{entry.type}</span>
                  <p className="text-slate-400">{entry.description}</p>
                </div>
                <span className={Number(entry.amountUsd) >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                  {Number(entry.amountUsd) >= 0 ? "+" : ""}${Number(entry.amountUsd).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
