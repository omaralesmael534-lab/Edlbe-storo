"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function TrackOrderSearchPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const router = useRouter();

  const handleGo = (e: React.FormEvent) => {
    e.preventDefault();
    if (orderNumber.trim()) {
      router.push(`/orders/${encodeURIComponent(orderNumber.trim())}`);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <form onSubmit={handleGo} className="luxury-glass rounded-2xl p-8 space-y-4 text-center">
        <h1 className="text-2xl font-black text-white">تتبع حالة الطلب</h1>
        <p className="text-xs text-slate-400">أدخل رقم الطلب (مثال: EDL-...) لمتابعة الدفع والشحن.</p>
        <input
          type="text"
          required
          placeholder="EDL-..."
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-3 text-sm text-white text-center font-mono"
        />
        <button
          type="submit"
          className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 py-3 text-sm font-bold text-white"
        >
          تتبع الآن
        </button>
      </form>
    </div>
  );
}
