"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingCart,
  Sun,
  Moon,
  Wallet,
  ShieldCheck,
  Globe,
  Menu,
  X,
} from "lucide-react";
import { useStore, CurrencyCode, COUNTRIES, CountryCode } from "./StoreProvider";
import { SupportedLocale } from "@/lib/i18n/translations";

export function Navbar() {
  const { locale, setLocale, t, country, setCountry, currency, setCurrency, theme, toggleTheme, cart } = useStore();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    router.push(`/games?q=${encodeURIComponent(query.trim())}`);
  };

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);

  return (
    <header className="sticky top-0 z-50 border-b border-blue-500/20 bg-[#06060b]/90 backdrop-blur-xl text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 shadow-neon-blue font-black text-lg">
            E
          </div>
          <div>
            <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-blue-400 via-sky-300 to-amber-400 bg-clip-text text-transparent">
              edlbe-store
            </span>
            <p className="text-[10px] text-slate-400 hidden sm:block">GLOBAL TOP-UP</p>
          </div>
        </Link>

        <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md relative">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="w-full rounded-xl border border-blue-500/30 bg-white/5 px-4 py-2 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute end-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-300 hover:text-sky-400"
          >
            <Search className="h-4 w-4" />
          </button>
        </form>

        <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-200">
          <Link href="/" className="hover:text-sky-400 transition">{t("navHome")}</Link>
          <Link href="/games" className="hover:text-sky-400 transition">{t("navGames")}</Link>
          <Link href="/offers" className="hover:text-sky-400 transition">{t("navOffers")}</Link>
          <Link href="/orders/track" className="hover:text-sky-400 transition">{t("navTrack")}</Link>
          <Link href="/support" className="hover:text-sky-400 transition">{t("navSupport")}</Link>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <select
            aria-label="Country"
            value={country}
            onChange={(e) => setCountry(e.target.value as CountryCode)}
            className="hidden sm:block rounded-lg border border-blue-500/25 bg-white/5 px-2 py-1 text-xs text-slate-200 focus:outline-none cursor-pointer"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code} className="bg-slate-900">
                {locale === "ar" ? c.labelAr : c.labelEn}
              </option>
            ))}
          </select>

          <div className="flex items-center rounded-lg border border-blue-500/25 bg-white/5 px-2 py-1 text-xs">
            <Globe className="h-3.5 w-3.5 text-sky-400 me-1" />
            <select
              aria-label="Language"
              value={locale}
              onChange={(e) => setLocale(e.target.value as SupportedLocale)}
              className="bg-transparent text-white focus:outline-none cursor-pointer"
            >
              <option value="ar" className="bg-slate-900">AR</option>
              <option value="en" className="bg-slate-900">EN</option>
              <option value="tr" className="bg-slate-900">TR</option>
            </select>
          </div>

          <select
            aria-label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="rounded-lg border border-blue-500/25 bg-white/5 px-2 py-1 text-xs text-amber-300 font-semibold focus:outline-none cursor-pointer"
          >
            <option value="USD" className="bg-slate-900">USD $</option>
            <option value="SYP" className="bg-slate-900">SYP</option>
            <option value="TRY" className="bg-slate-900">TRY ₺</option>
            <option value="SAR" className="bg-slate-900">SAR</option>
            <option value="AED" className="bg-slate-900">AED</option>
            <option value="EUR" className="bg-slate-900">EUR €</option>
            <option value="USDT" className="bg-slate-900">USDT</option>
            <option value="USDC" className="bg-slate-900">USDC</option>
          </select>

          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-lg border border-white/10 p-2 text-slate-300 hover:text-amber-300"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            href="/wallet"
            className="hidden sm:flex items-center gap-1 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1.5 text-xs text-blue-200 hover:bg-blue-500/20"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>{t("navWallet")}</span>
          </Link>

          <Link
            href="/cart"
            className="relative rounded-lg border border-sky-500/30 bg-sky-500/10 p-2 text-sky-300 hover:bg-sky-500/20"
          >
            <ShoppingCart className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -end-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-black">
                {cartCount}
              </span>
            )}
          </Link>

          <Link
            href="/admin"
            title={t("navAdmin")}
            className="hidden sm:flex rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-amber-300 hover:bg-amber-500/20"
          >
            <ShieldCheck className="h-4 w-4" />
          </Link>

          <Link
            href="/login"
            className="hidden sm:inline-flex rounded-lg bg-gradient-to-r from-blue-600 to-sky-500 px-3 py-1.5 text-xs font-bold text-white shadow-neon-blue hover:opacity-90"
          >
            {t("login")}
          </Link>

          <button
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Menu"
            className="lg:hidden rounded-lg border border-white/10 p-2 text-slate-300"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="lg:hidden border-t border-blue-500/20 bg-[#090914] px-4 py-3 space-y-2.5 text-sm">
          <form onSubmit={handleSearch} className="relative pb-1">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="w-full rounded-xl border border-blue-500/30 bg-white/5 px-3 py-2 text-xs text-white placeholder-slate-400"
            />
          </form>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value as CountryCode)}
            className="w-full rounded-lg border border-blue-500/25 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200"
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code} className="bg-slate-900">
                {locale === "ar" ? c.labelAr : c.labelEn}
              </option>
            ))}
          </select>
          <Link href="/games" onClick={() => setMenuOpen(false)} className="block py-1 text-slate-200">{t("navGames")}</Link>
          <Link href="/offers" onClick={() => setMenuOpen(false)} className="block py-1 text-slate-200">{t("navOffers")}</Link>
          <Link href="/orders/track" onClick={() => setMenuOpen(false)} className="block py-1 text-slate-200">{t("navTrack")}</Link>
          <Link href="/wallet" onClick={() => setMenuOpen(false)} className="block py-1 text-slate-200">{t("navWallet")}</Link>
          <Link href="/support" onClick={() => setMenuOpen(false)} className="block py-1 text-slate-200">{t("navSupport")}</Link>
          <Link href="/admin" onClick={() => setMenuOpen(false)} className="block py-1 text-amber-300">{t("navAdmin")}</Link>
          <Link href="/login" onClick={() => setMenuOpen(false)} className="block py-1 text-sky-400">{t("login")}</Link>
        </div>
      )}
    </header>
  );
}
