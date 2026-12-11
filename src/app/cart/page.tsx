"use client";

import React from "react";
import Link from "next/link";
import { Trash2, ArrowRight, ShoppingBag } from "lucide-react";
import { useStore } from "@/components/layout/StoreProvider";

export default function CartPage() {
  const { cart, removeFromCart, clearCart, formatPrice } = useStore();
  const totalUsd = cart.reduce((acc, i) => acc + i.priceUsd * i.quantity, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black text-white">سلة المشتريات</h1>
        {cart.length > 0 && (
          <button
            onClick={clearCart}
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
          >
            تفريغ السلة
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="luxury-glass rounded-2xl p-10 text-center space-y-4">
          <ShoppingBag className="h-10 w-10 text-sky-400 mx-auto" />
          <p className="text-slate-400">السلة فارغة حالياً.</p>
          <Link
            href="/games"
            className="inline-flex rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-6 py-2.5 text-sm font-bold text-white shadow-neon-blue"
          >
            استعرض الألعاب
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {cart.map((item) => (
            <div
              key={`${item.packageId}-${item.playerId}`}
              className="luxury-glass flex items-center justify-between gap-4 rounded-2xl p-4"
            >
              <div className="flex items-center gap-4">
                <img
                  src={item.imageUrl}
                  alt={item.packageName}
                  className="h-14 w-14 rounded-xl object-cover"
                />
                <div>
                  <h2 className="font-bold text-white">{item.gameName} — {item.packageName}</h2>
                  <p className="text-xs text-slate-400">
                    ID: {item.playerId} {item.serverName ? `• ${item.serverName}` : ""} • ×{item.quantity}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-bold text-sky-400">
                  {formatPrice(item.priceUsd * item.quantity)}
                </span>
                <button
                  onClick={() => removeFromCart(item.packageId, item.playerId)}
                  aria-label="Remove item"
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          <div className="luxury-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
            <div>
              <p className="text-xs text-slate-400">الإجمالي</p>
              <p className="text-2xl font-black text-amber-400">{formatPrice(totalUsd)}</p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/games"
                className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold text-slate-300 hover:border-sky-400"
              >
                إضافة المزيد
              </Link>
              <Link
                href="/checkout"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-6 py-3 text-sm font-bold text-white shadow-neon-blue"
              >
                إتمام الدفع
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
