import Link from "next/link";
import { GameCategory } from "@prisma/client";
import { Clock, Search, Sparkles } from "lucide-react";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const CATEGORIES: { key: string; label: string }[] = [
  { key: "ALL", label: "الكل" },
  { key: "MOBILE_TOPUP", label: "ألعاب الجوال" },
  { key: "PC_TOPUP", label: "ألعاب الكمبيوتر" },
  { key: "DIGITAL_CARD", label: "البطاقات الرقمية" },
  { key: "SOCIAL_APP", label: "تطبيقات التواصل" },
];

export default async function GamesCatalogPage({
  searchParams,
}: {
  searchParams: { q?: string; category?: string };
}) {
  const q = searchParams.q?.trim() || "";
  const rawCat = searchParams.category?.trim().toUpperCase() || "ALL";
  const validCategories = new Set<string>(Object.values(GameCategory));
  const activeCategory = validCategories.has(rawCat) ? (rawCat as GameCategory) : null;

  const games = await prisma.game
    .findMany({
      where: {
        isActive: true,
        ...(activeCategory ? { category: activeCategory } : {}),
        ...(q
          ? {
              OR: [
                { nameAr: { contains: q, mode: "insensitive" } },
                { nameEn: { contains: q, mode: "insensitive" } },
                { nameTr: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        packages: { where: { isActive: true }, orderBy: { baseCostUsd: "asc" }, take: 1 },
      },
      orderBy: { sortOrder: "asc" },
    })
    .catch(() => []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-white">جميع الألعاب والبطاقات</h1>
          <p className="text-xs text-slate-400 mt-1">اختر لعبتك المفضلة للشحن الفوري والآمن</p>
        </div>
        <span className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-bold text-sky-300">
          {games.length} منتج متاح
        </span>
      </div>

      {/* Search & Category Filters */}
      <div className="luxury-glass rounded-2xl p-4 space-y-3">
        <form method="GET" action="/games" className="flex flex-wrap gap-2">
          {activeCategory && <input type="hidden" name="category" value={activeCategory} />}
          <div className="relative flex-1 min-w-[200px]">
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="ابحث عن لعبة أو بطاقة (PUBG, Free Fire, Jawaker...)"
              className="w-full rounded-xl border border-blue-500/30 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
            />
            <Search className="absolute end-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-5 py-2.5 text-xs font-bold text-white shadow-neon-blue"
          >
            بحث
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const selected = (activeCategory || "ALL") === cat.key;
            const href =
              cat.key === "ALL"
                ? q ? `/games?q=${encodeURIComponent(q)}` : "/games"
                : q ? `/games?category=${cat.key}&q=${encodeURIComponent(q)}` : `/games?category=${cat.key}`;
            return (
              <Link
                key={cat.key}
                href={href}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                  selected
                    ? "bg-blue-600 text-white shadow-neon-blue"
                    : "border border-white/10 bg-white/5 text-slate-300 hover:border-sky-400/50"
                }`}
              >
                {cat.label}
              </Link>
            );
          })}
        </div>
      </div>

      {games.length === 0 ? (
        <div className="luxury-glass rounded-2xl p-10 text-center space-y-3">
          <p className="text-slate-300 font-bold">لم يتم العثور على ألعاب مطابقة لبحثك.</p>
          <Link href="/games" className="inline-flex rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white">
            عرض جميع الألعاب
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {games.map((g) => (
            <Link
              key={g.id}
              href={`/games/${g.slug}`}
              className="luxury-glass neon-border-hover rounded-2xl p-3 group flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-square overflow-hidden rounded-xl bg-black/50">
                  <img
                    src={g.imageUrl}
                    alt={g.nameEn}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  {g.isBestSeller && (
                    <span className="absolute top-2 start-2 inline-flex items-center gap-1 rounded-lg bg-amber-500/90 px-2 py-0.5 text-[10px] font-black text-black">
                      <Sparkles className="h-2.5 w-2.5" /> الأكثر مبيعاً
                    </span>
                  )}
                </div>
                <h2 className="mt-3 font-bold text-white truncate">{g.nameAr}</h2>
                <p className="text-xs text-slate-400 truncate">{g.nameEn}</p>
              </div>
              <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                  <Clock className="h-3 w-3" /> {g.executionTime}
                </span>
                <span className="rounded-lg bg-blue-600/30 px-2 py-0.5 font-bold text-blue-200">
                  اشحن
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
