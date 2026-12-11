"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Clock, Copy, RefreshCw, Upload } from "lucide-react";

export default function OrderTrackingPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = params.orderNumber;
  const [data, setData] = useState<any>(null);
  const [txId, setTxId] = useState("");
  const [senderAccount, setSenderAccount] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [copied, setCopied] = useState("");
  const [timeLeft, setTimeLeft] = useState("");

  const loadOrder = useCallback(() => {
    fetch(`/api/orders/${orderNumber}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {});
  }, [orderNumber]);

  useEffect(() => {
    loadOrder();
    const poll = setInterval(loadOrder, 10000);
    return () => clearInterval(poll);
  }, [loadOrder]);

  useEffect(() => {
    const expiresAt = data?.order?.cryptoRequest?.expiresAt;
    if (!expiresAt) return;
    const tick = () => {
      const diff = new Date(expiresAt).getTime() - Date.now();
      if (diff <= 0) return setTimeLeft("منتهي الصلاحية");
      const m = Math.floor(diff / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTimeLeft(`${m}:${String(s).padStart(2, "0")}`);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [data?.order?.cryptoRequest?.expiresAt]);

  const copyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 2000);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 900;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setReceiptUrl(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleCryptoVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg("جاري التحقق على البلوكشين...");
    const res = await fetch(`/api/orders/${orderNumber}/crypto-verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ txId }),
    });
    const json = await res.json();
    setStatusMsg(json.message || json.error || "تم التحديث");
    loadOrder();
  };

  const handleProofSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/orders/${orderNumber}/syrian-proof`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senderAccount, referenceNo, receiptUrl: receiptUrl || `REF:${referenceNo}` }),
    });
    const json = await res.json();
    setStatusMsg(res.ok ? "تم رفع الإثبات بنجاح، بانتظار مراجعة الإدارة." : json.error);
    loadOrder();
  };

  if (!data?.order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center text-slate-400">
        جاري تحميل تفاصيل الطلب {orderNumber}...
      </div>
    );
  }

  const { order, paymentConfig, qrDataUrl } = data;
  const accDetails = (paymentConfig?.accountDetails || {}) as Record<string, any>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <div className="luxury-glass rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-400">رقم الطلب</p>
          <h1 className="text-2xl font-black text-white">{order.orderNumber}</h1>
          <p className="text-xs text-sky-300">
            {order.game?.nameAr || order.game?.nameEn} — {order.package?.nameAr || order.package?.nameEn} • ID: {order.playerId}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-lg bg-blue-600/25 border border-blue-400/40 px-3 py-1.5 text-blue-200">
            الدفع: {order.paymentStatus}
          </span>
          <span className="rounded-lg bg-sky-600/25 border border-sky-400/40 px-3 py-1.5 text-sky-200">
            الشحن: {order.fulfillmentStatus}
          </span>
          <button
            type="button"
            onClick={loadOrder}
            title="تحديث"
            className="rounded-lg border border-white/15 p-1.5 text-slate-300 hover:text-sky-400"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Crypto Payment Section */}
      {order.cryptoRequest && (
        <div className="luxury-glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-sky-400">
            الدفع عبر {order.cryptoRequest.currency} ({order.cryptoRequest.network})
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 items-center">
            {qrDataUrl && (
              <div className="bg-white p-3 rounded-xl w-fit mx-auto">
                <img src={qrDataUrl} alt="Payment QR" className="h-44 w-44" />
              </div>
            )}
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-slate-400">المبلغ المطلوب بدقة</p>
                <p className="text-xl font-black text-amber-400">
                  {order.cryptoRequest.expectedAmount} {order.cryptoRequest.currency}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">عنوان المحفظة</p>
                <div className="flex items-center gap-2 rounded-lg bg-black/50 p-2.5 text-xs font-mono text-white break-all">
                  <span>{order.cryptoRequest.depositAddress}</span>
                  <button
                    type="button"
                    onClick={() => copyText(order.cryptoRequest.depositAddress, "wallet")}
                    className="text-sky-400 shrink-0"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
                {copied === "wallet" && <span className="text-[11px] text-emerald-400">تم نسخ العنوان!</span>}
              </div>
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-amber-400" />
                الوقت المتبقي: <span className="font-bold text-amber-300">{timeLeft}</span>
              </p>
            </div>
          </div>

          <form onSubmit={handleCryptoVerify} className="flex flex-wrap gap-2 pt-3 border-t border-white/10">
            <input
              type="text"
              required
              placeholder="أدخل TXID / Transaction Hash للتحقق الفوري"
              value={txId}
              onChange={(e) => setTxId(e.target.value)}
              className="flex-1 rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-xs text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-bold text-black hover:bg-sky-400"
            >
              تحقق على البلوكشين
            </button>
          </form>
        </div>
      )}

      {/* Syrian Manual Payment Section */}
      {paymentConfig?.requiresProof && !order.manualProof && (
        <div className="luxury-glass rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-amber-400">{paymentConfig.nameAr}</h2>
          <p className="text-xs text-slate-300">{paymentConfig.instructionsAr}</p>

          <div className="rounded-xl border border-amber-400/30 bg-black/40 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">رقم الحساب / الهاتف:</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-white text-sm">
                  {accDetails.account || accDetails.number || accDetails.wallet || "يُرجى التواصل مع الدعم"}
                </span>
                {(accDetails.account || accDetails.number) && (
                  <button
                    type="button"
                    onClick={() => copyText(String(accDetails.account || accDetails.number), "acc")}
                    className="text-sky-400"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            {(accDetails.holder || accDetails.name) && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">اسم المستلم / ملاحظة:</span>
                <span className="font-bold text-sky-300">{accDetails.holder || accDetails.name}</span>
              </div>
            )}
            {copied === "acc" && <p className="text-emerald-400">تم نسخ رقم الحساب!</p>}
          </div>

          <form onSubmit={handleProofSubmit} className="space-y-3">
            <input
              type="text"
              required
              placeholder="رقم الحساب أو الهاتف المُحوِّل منه"
              value={senderAccount}
              onChange={(e) => setSenderAccount(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
            />
            <input
              type="text"
              required
              placeholder="رقم العملية / المرجع"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white"
            />
            <div className="space-y-2">
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-sky-400/40 bg-sky-500/10 px-4 py-3 text-xs font-bold text-sky-300 cursor-pointer hover:bg-sky-500/20">
                <Upload className="h-4 w-4" />
                <span>{receiptUrl.startsWith("data:image") ? "تم إرفاق صورة الإشعار ✓ (اضغط للتغيير)" : "ارفع صورة إشعار التحويل من هاتفك"}</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
              <input
                type="text"
                placeholder="أو الصق رابط الإشعار (اختياري إذا رفعت الصورة)"
                value={receiptUrl.startsWith("data:image") ? "" : receiptUrl}
                onChange={(e) => setReceiptUrl(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2 text-xs text-white"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-black hover:bg-amber-400"
            >
              إرسال إثبات التحويل
            </button>
          </form>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl border border-sky-400/40 bg-sky-500/10 p-3 text-xs font-bold text-sky-300">
          {statusMsg}
        </div>
      )}

      {/* Timeline */}
      <div className="luxury-glass rounded-2xl p-6 space-y-3">
        <h3 className="font-bold text-white">سجل أحداث الطلب (تحديث تلقائي)</h3>
        <div className="space-y-2">
          {order.events?.map((ev: any) => (
            <div key={ev.id} className="flex items-start gap-2.5 text-xs">
              <CheckCircle2 className="h-4 w-4 text-blue-400 mt-0.5 shrink-0" />
              <div>
                <span className="font-bold text-white">{ev.stage}</span>
                <p className="text-slate-400">{ev.message}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
