"use client";

import React from "react";
import Link from "next/link";
import { useStore } from "./StoreProvider";

export function Footer() {
  const { t } = useStore();
  return (
    <footer className="mt-20 border-t border-blue-500/20 bg-[#050509] text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <h3 className="text-lg font-extrabold bg-gradient-to-r from-blue-400 to-sky-400 bg-clip-text text-transparent">
            edlbe-store
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">{t("tagline")}</p>
        </div>

        <div>
          <h4 className="text-sm font-bold text-white mb-3">{t("navGames")}</h4>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li><Link href="/games/pubg-mobile" className="hover:text-sky-400">PUBG Mobile</Link></li>
            <li><Link href="/games/free-fire" className="hover:text-sky-400">Free Fire</Link></li>
            <li><Link href="/games/mobile-legends" className="hover:text-sky-400">Mobile Legends</Link></li>
            <li><Link href="/games/jawaker" className="hover:text-sky-400">Jawaker</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-bold text-white mb-3">{t("navSupport")}</h4>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li><Link href="/support" className="hover:text-sky-400">{t("navSupport")}</Link></li>
            <li><Link href="/faq" className="hover:text-sky-400">FAQ</Link></li>
            <li><Link href="/about" className="hover:text-sky-400">About edlbe-store</Link></li>
            <li><Link href="/orders/track" className="hover:text-sky-400">{t("navTrack")}</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-bold text-white mb-3">Legal & Security</h4>
          <ul className="space-y-1.5 text-xs text-slate-400">
            <li><Link href="/privacy" className="hover:text-sky-400">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-sky-400">Terms of Service</Link></li>
            <li><Link href="/refund-policy" className="hover:text-sky-400">Refund Policy</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 text-center text-xs text-slate-500">
        {t("footerRights")}
      </div>
    </footer>
  );
}
