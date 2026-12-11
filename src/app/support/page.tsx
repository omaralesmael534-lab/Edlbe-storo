"use client";

import React, { useState } from "react";

export default function SupportPage() {
  const [email, setEmail] = useState("");
  const [orderNo, setOrderNo] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, orderNo: orderNo || undefined, subject, message }),
    });
    if (res.ok) {
      setSent(true);
      setSubject("");
      setMessage("");
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <h1 className="text-3xl font-black text-white">الدعم الفني ومركز المساعدة</h1>
      <form onSubmit={submitTicket} className="luxury-glass rounded-2xl p-6 space-y-4">
        <input
          type="email"
          required
          placeholder="بريدك الإلكتروني"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
        />
        <input
          type="text"
          placeholder="رقم الطلب (إن وجد)"
          value={orderNo}
          onChange={(e) => setOrderNo(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
        />
        <input
          type="text"
          required
          placeholder="عنوان التذكرة"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
        />
        <textarea
          required
          rows={4}
          placeholder="اشرح المشكلة أو الاستفسار بالتفصيل..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
        />
        <button
          type="submit"
          className="rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-6 py-2.5 text-sm font-bold text-white"
        >
          إرسال التذكرة
        </button>
        {sent && (
          <p className="text-xs font-bold text-emerald-400">
            تم فتح التذكرة بنجاح وسيتواصل معك فريق الدعم قريباً.
          </p>
        )}
      </form>
    </div>
  );
}
