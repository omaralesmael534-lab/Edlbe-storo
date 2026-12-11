"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, referralCode: referralCode || undefined, marketingOptIn }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "تعذر إنشاء الحساب");
      return;
    }
    router.push("/profile");
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <form onSubmit={handleSubmit} className="luxury-glass rounded-2xl p-8 space-y-4">
        <h1 className="text-2xl font-black text-white text-center">إنشاء حساب جديد</h1>
        <input
          type="text"
          required
          placeholder="الاسم الكامل"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
        />
        <input
          type="email"
          required
          placeholder="البريد الإلكتروني"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder="كلمة المرور (8 أحرف على الأقل)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
        />
        <input
          type="text"
          placeholder="كود الإحالة (اختياري)"
          value={referralCode}
          onChange={(e) => setReferralCode(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
        />
        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={marketingOptIn}
            onChange={(e) => setMarketingOptIn(e.target.checked)}
          />
          أوافق على استلام إشعارات العروض والخصومات عبر البريد
        </label>
        {error && <p className="text-xs font-bold text-rose-400">{error}</p>}
        <button
          type="submit"
          className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 py-3 text-sm font-bold text-white"
        >
          إنشاء الحساب
        </button>
        <p className="text-center text-xs text-slate-400">
          لديك حساب بالفعل؟{" "}
          <Link href="/login" className="text-sky-400 hover:underline">تسجيل الدخول</Link>
        </p>
      </form>
    </div>
  );
}
