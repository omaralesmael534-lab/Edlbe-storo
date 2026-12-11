"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Flame, Minus, Plus, ShieldCheck, ShoppingCart, Sparkles, Zap } from "lucide-react";
import { COUNTRIES, CountryCode, useStore } from "@/components/layout/StoreProvider";
import { calculatePackagePrice } from "@/lib/currency/converter";

interface ServerItem {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  nameTr: string;
  region: string;
}

interface PackageItem {
  id: string;
  nameAr: string;
  nameEn: string;
  nameTr: string;
  amount: number;
  unit: string;
  imageUrl: string;
  baseCostUsd: string | number;
  profitMarginPct: string | number | null;
  discountPct: string | number;
  isHotOffer: boolean;
}

interface GameProps {
  game: {
    id: string;
    slug: string;
    nameAr: string;
    nameEn: string;
    nameTr: string;
    imageUrl: string;
    descriptionAr: string;
    descriptionEn: string;
    descriptionTr: string;
    instructionsAr: string;
    instructionsEn: string;
    instructionsTr: string;
    executionTime: string;
    requiresServer: boolean;
    playerIdLabelAr: string;
    playerIdLabelEn: string;
    playerIdLabelTr: string;
    profitMarginPct: string | number;
    servers: ServerItem[];
    packages: PackageItem[];
  };
}

export function GameTopUpClient({ game }: GameProps) {
  const { locale, country, setCountry, formatPrice, addToCart, t } = useStore();
  const router = useRouter();

  const [selectedServerId, setSelectedServerId] = useState<string>(
    game.servers[0]?.id || ""
  );
  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    game.packages[0]?.id || ""
  );
  const [playerId, setPlayerId] = useState("");
  const [countryCode, setCountryCode] = useState<CountryCode>(country || "SY");
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [addedNotice, setAddedNotice] = useState(false);

  useEffect(() => {
    if (country) {
      setCountryCode(country);
    }
  }, [country]);

  const title =
    locale === "ar" ? game.nameAr : locale === "tr" ? game.nameTr : game.nameEn;
  const desc =
    locale === "ar"
      ? game.descriptionAr
      : locale === "tr"
      ? game.descriptionTr
      : game.descriptionEn;
  const instr =
    locale === "ar"
      ? game.instructionsAr
      : locale === "tr"
      ? game.instructionsTr
      : game.instructionsEn;
  const idLabel =
    locale === "ar"
      ? game.playerIdLabelAr
      : locale === "tr"
      ? game.playerIdLabelTr
      : game.playerIdLabelEn;

  const selectedPkg = game.packages.find((p) => p.id === selectedPackageId);

  const getPkgPriceUsd = (pkg: PackageItem) => {
    const res = calculatePackagePrice({
      baseCostUsd: Number(pkg.baseCostUsd),
      gameMarginPct: Number(game.profitMarginPct),
      packageMarginPct: pkg.profitMarginPct ? Number(pkg.profitMarginPct) : null,
      discountPct: Number(pkg.discountPct || 0),
      countryCode,
      quantity: 1,
      exchangeRateToUsd: 1,
    });
    return res.totalUsd;
  };

  const handleCheckout = (goNow: boolean) => {
    if (!playerId.trim()) {
      setError(
        locale === "ar"
          ? "يرجى إدخال معرّف اللاعب (Player ID) أولاً"
          : locale === "tr"
          ? "Lütfen önce Oyuncu ID girin"
          : "Please enter your Player ID first"
      );
      return;
    }
    if (!selectedPkg) {
      setError(
        locale === "ar"
          ? "يرجى اختيار الباقة"
          : locale === "tr"
          ? "Lütfen bir paket seçin"
          : "Please select a package"
      );
      return;
    }
    setError("");
    const server = game.servers.find((s) => s.id === selectedServerId);
    addToCart({
      packageId: selectedPkg.id,
      gameSlug: game.slug,
      gameName: title,
      packageName: locale === "ar" ? selectedPkg.nameAr : locale === "tr" ? selectedPkg.nameTr : selectedPkg.nameEn,
      serverId: server?.id,
      serverName: server ? (locale === "ar" ? server.nameAr : locale === "tr" ? server.nameTr : server.nameEn) : undefined,
      playerId: playerId.trim(),
      priceUsd: getPkgPriceUsd(selectedPkg),
      imageUrl: selectedPkg.imageUrl,
      quantity,
    });
    if (goNow) {
      router.push("/checkout");
    } else {
      setAddedNotice(true);
      setTimeout(() => setAddedNotice(false), 2600);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 grid gap-6 lg:gap-8 lg:grid-cols-3">
      {/* Left Column: Game Header + Instructions */}
      <div className="space-y-5">
        <div className="luxury-glass rounded-2xl p-5 space-y-4">
          <div className="aspect-square overflow-hidden rounded-xl bg-black/40 border border-white/10">
            <img src={game.imageUrl} alt={game.nameEn} className="h-full w-full object-cover" />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="text-2xl font-black text-white">{title}</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                <Sparkles className="h-3 w-3" />
                {locale === "ar" ? "شحن فوري" : locale === "tr" ? "Anında" : "Instant"}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">{desc}</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold pt-1 border-t border-white/10">
            <Clock className="h-4 w-4 shrink-0" />
            <span>{t("estimatedTime")}: {game.executionTime}</span>
          </div>
        </div>

        <div className="luxury-glass rounded-2xl p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-sky-400 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            {t("instructions")}
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">{instr}</p>
        </div>
      </div>

      {/* Right Column: Server + Player ID + Packages */}
      <div className="lg:col-span-2 space-y-6">
        {/* Step 1: Country, Server & Player ID */}
        <div className="luxury-glass rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-sky-400">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/20 text-sky-300">1</span>
            <span>{locale === "ar" ? "بيانات الحساب والمنطقة" : locale === "tr" ? "Hesap ve Bölge Bilgileri" : "Account & Region Details"}</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {locale === "ar" ? "الدولة / المنطقة" : locale === "tr" ? "Ülke / Bölge" : "Country / Region"}
              </label>
              <select
                value={countryCode}
                onChange={(e) => {
                  const next = e.target.value as CountryCode;
                  setCountryCode(next);
                  setCountry(next);
                }}
                className="w-full rounded-xl border border-blue-500/30 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {locale === "ar" ? c.labelAr : c.labelEn}
                  </option>
                ))}
              </select>
            </div>

            {game.servers.length > 0 && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  {t("selectServer")}
                </label>
                <select
                  value={selectedServerId}
                  onChange={(e) => setSelectedServerId(e.target.value)}
                  className="w-full rounded-xl border border-blue-500/30 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  {game.servers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {locale === "ar" ? s.nameAr : locale === "tr" ? s.nameTr : s.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {idLabel}
              </label>
              <input
                type="text"
                value={playerId}
                onChange={(e) => {
                  setPlayerId(e.target.value);
                  if (error) setError("");
                }}
                placeholder={locale === "ar" ? "مثال: 5123456789" : "e.g. 5123456789"}
                className="w-full rounded-xl border border-blue-500/30 bg-black/50 px-4 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {locale === "ar" ? "الكمية" : locale === "tr" ? "Adet" : "Quantity"}
              </label>
              <div className="flex items-center rounded-xl border border-blue-500/30 bg-black/50 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="px-3 py-2.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="w-full bg-transparent text-center text-sm font-bold text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="px-3 py-2.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Step 2: Packages Grid */}
        <div className="luxury-glass rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/20 text-xs font-black text-sky-300">2</span>
              <h2 className="text-lg font-extrabold text-white">{t("selectPackage")}</h2>
            </div>
            <span className="text-xs text-slate-400">
              {game.packages.length} {locale === "ar" ? "باقة متاحة" : locale === "tr" ? "paket" : "packages"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {game.packages.map((pkg) => {
              const priceUsd = getPkgPriceUsd(pkg);
              const discount = Number(pkg.discountPct || 0);
              const isSelected = pkg.id === selectedPackageId;
              const pkgTitle =
                locale === "ar" ? pkg.nameAr : locale === "tr" ? pkg.nameTr : pkg.nameEn;

              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedPackageId(pkg.id)}
                  className={`relative rounded-xl border p-3.5 text-start transition-all ${
                    isSelected
                      ? "border-sky-400 bg-blue-600/25 shadow-neon-blue ring-1 ring-sky-400/50"
                      : "border-white/10 bg-white/5 hover:border-blue-400/50 hover:bg-white/10"
                  }`}
                >
                  <div className="absolute top-2 end-2 flex items-center gap-1">
                    {discount > 0 && (
                      <span className="rounded bg-rose-500/90 px-1.5 py-0.5 text-[10px] font-black text-white">
                        -{discount}%
                      </span>
                    )}
                    {pkg.isHotOffer && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-black">
                        <Flame className="h-2.5 w-2.5" />
                        HOT
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <img
                      src={pkg.imageUrl}
                      alt={pkg.nameEn}
                      className="h-12 w-12 shrink-0 rounded-lg object-cover border border-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white truncate pe-6">
                        {pkgTitle}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {pkg.amount} {pkg.unit}
                      </p>
                      <p className="text-sm font-black text-sky-400 mt-0.5">
                        {formatPrice(priceUsd)}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-300">
              {error}
            </p>
          )}

          {addedNotice && (
            <p className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300">
              <Check className="h-4 w-4" />
              {locale === "ar"
                ? "تمت إضافة الباقة إلى السلة بنجاح!"
                : locale === "tr"
                ? "Paket sepete eklendi!"
                : "Package added to cart!"}
            </p>
          )}

          {selectedPkg && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
              <div>
                <p className="text-xs text-slate-400">
                  {locale === "ar" ? "الإجمالي النهائي" : locale === "tr" ? "Toplam Tutar" : "Final Total"}
                </p>
                <p className="text-2xl font-black text-amber-400">
                  {formatPrice(getPkgPriceUsd(selectedPkg) * quantity)}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => handleCheckout(false)}
                  className="flex items-center gap-2 rounded-xl border border-blue-500/40 bg-white/5 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10 transition"
                >
                  <ShoppingCart className="h-4 w-4" />
                  {locale === "ar" ? "أضف للسلة" : locale === "tr" ? "Sepete Ekle" : "Add to Cart"}
                </button>
                <button
                  type="button"
                  onClick={() => handleCheckout(true)}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-6 py-2.5 text-sm font-bold text-white shadow-neon-blue hover:opacity-95 transition"
                >
                  <Zap className="h-4 w-4" />
                  {t("proceedCheckout")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
