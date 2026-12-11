"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [needs2fa, setNeeds2fa] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, totpCode: needs2fa ? totpCode : undefined }),
    });
    const data = await res.json();
    if (data.requiresTwoFactor) {
      setNeeds2fa(true);
      return;
    }
    if (!res.ok) {
      setError(data.error || "فشل تسجيل الدخول");
      return;
    }
    router.push(data.user?.role === "CUSTOMER" ? "/profile" : "/admin");
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <form onSubmit={handleSubmit} className="luxury-glass rounded-2xl p-8 space-y-5">
        <h1 className="text-2xl font-black text-white text-center">تسجيل الدخول — edlbe-store</h1>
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
          placeholder="كلمة المرور"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
        />
        {needs2fa && (
          <input
            type="text"
            required
            placeholder="رمز المصادقة الثنائية (2FA)"
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value)}
            className="w-full rounded-xl border border-amber-400/40 bg-black/50 px-4 py-2.5 text-sm text-white"
          />
        )}
        {error && <p className="text-xs font-bold text-rose-400">{error}</p>}
        <button
          type="submit"
          className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 py-3 text-sm font-bold text-white shadow-neon-blue"
        >
          دخول
        </button>
        <p className="text-center text-xs text-slate-400">
          ليس لديك حساب؟{" "}
          <Link href="/register" className="text-sky-400 hover:underline">إنشاء حساب جديد</Link>
        </p>
      </form>
    </div>
  );
}
