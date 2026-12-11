import Link from "next/link";
import { Zap, Shield, CreditCard, Coins, Headphones, Gamepad2, Monitor, Gift, MessageCircle, Flame } from "lucide-react";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [games, hotPackages] = await Promise.all([
    prisma.game
      .findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: {
          packages: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, take: 1 },
        },
      })
      .catch(() => []),
    prisma.package
      .findMany({
        where: { isActive: true, OR: [{ isHotOffer: true }, { discountPct: { gt: 0 } }] },
        include: { game: true },
        orderBy: { discountPct: "desc" },
        take: 4,
      })
      .catch(() => []),
  ]);

  const bestSellers = games.filter((g) => g.isBestSeller).slice(0, 8);
  const mostTopped = games.filter((g) => g.isMostToppedUp).slice(0, 8);
  const digitalCards = games.filter((g) => g.category === "DIGITAL_CARD").slice(0, 4);

  const categoryCards = [
    { key: "MOBILE_TOPUP", title: "ألعاب الجوال", sub: "PUBG • Free Fire • MLBB", icon: Gamepad2, color: "text-sky-400" },
    { key: "PC_TOPUP", title: "ألعاب الكمبيوتر", sub: "Valorant • Steam • Fortnite", icon: Monitor, color: "text-blue-400" },
    { key: "DIGITAL_CARD", title: "البطاقات الرقمية", sub: "iTunes • Google Play • PSN", icon: Gift, color: "text-amber-400" },
    { key: "SOCIAL_APP", title: "تطبيقات التواصل", sub: "جواكر • تطبيقات البث", icon: MessageCircle, color: "text-emerald-400" },
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Banner with User's Uploaded Store Background */}
      <section className="store-grid-bg relative isolate overflow-hidden border-b border-blue-500/20">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-40"
          style={{ backgroundImage: "url('/images/store-bg.png')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050b16] via-[#050b16]/80 to-[#08234a]/55" />

        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:py-28 lg:py-32">
          <div className="max-w-3xl space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-500/40 bg-blue-500/15 px-4 py-1.5 text-xs font-semibold text-blue-200 shadow-neon-blue">
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              شحن فوري وآمن 24/7 — سوريا والعالم | edlbe-store
            </span>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black leading-[1.2] tracking-tight text-white">
              منصة{" "}
              <span className="bg-gradient-to-r from-blue-400 via-sky-300 to-amber-400 bg-clip-text text-transparent">
                edlbe-store
              </span>{" "}
              شحن الألعاب والبطاقات الرقمية بسرعة وثقة
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed">
              اشحن ألعابك المفضلة خلال ثوانٍ مع دعم كامل لـ <strong>شام كاش</strong> و
              <strong>سيريتل كاش</strong> والتحويل المصرفي، بالإضافة إلى الدفع المباشر بـ{" "}
              <strong>USDT و USDC</strong> مع تحقق بلوكشين تلقائي.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/games"
                className="rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 px-6 py-3 text-sm font-bold text-white shadow-neon-blue hover:opacity-95 transition"
              >
                استعرض جميع الألعاب
              </Link>
              <Link
                href="/offers"
                className="rounded-xl border border-blue-500/40 bg-white/5 px-6 py-3 text-sm font-bold text-slate-100 hover:border-sky-400 transition"
              >
                أحدث العروض
              </Link>
              <Link
                href="/orders/track"
                className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-6 py-3 text-sm font-bold text-amber-300 hover:bg-amber-500/20 transition"
              >
                تتبع طلبك
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Live Store Metrics */}
      <section className="mx-auto -mt-5 grid max-w-7xl grid-cols-2 gap-3 px-4 sm:grid-cols-4">
        {[
          { value: `${games.length || 16}+`, label: "لعبة وبطاقة رقمية" },
          { value: "24/7", label: "خدمة متواصلة ودعم فني" },
          { value: "8 عملات", label: "دفع محلي وعالمي وكريبتو" },
          { value: "تشفير كامل", label: "حماية المعاملات والبيانات" },
        ].map((item) => (
          <div key={item.label} className="luxury-glass rounded-xl px-4 py-4 text-center">
            <p className="text-lg font-black text-sky-300">{item.value}</p>
            <p className="mt-1 text-[11px] text-slate-400">{item.label}</p>
          </div>
        ))}
      </section>

      {/* Categories Quick-Launch */}
      <section className="mx-auto max-w-7xl px-4">
        <h2 className="mb-5 text-2xl font-extrabold text-white">تصفح حسب التصنيف</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {categoryCards.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.key}
                href={`/games?category=${c.key}`}
                className="luxury-glass neon-border-hover rounded-2xl p-5 flex items-center gap-3.5"
              >
                <div className="rounded-xl bg-white/5 p-3">
                  <Icon className={`h-6 w-6 ${c.color}`} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-white text-sm truncate">{c.title}</h3>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{c.sub}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Best Sellers */}
      <section className="mx-auto max-w-7xl px-4">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-extrabold text-white">الألعاب الأكثر مبيعاً</h2>
          <Link href="/games" className="text-sm text-sky-400 hover:underline">
            عرض الكل
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {(bestSellers.length > 0 ? bestSellers : games.slice(0, 8)).map((game) => (
            <Link
              key={game.id}
              href={`/games/${game.slug}`}
              className="luxury-glass neon-border-hover group overflow-hidden rounded-2xl p-3"
            >
              <div className="relative aspect-square overflow-hidden rounded-xl bg-black/50">
                <img
                  src={game.imageUrl}
                  alt={game.nameEn}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </div>
              <div className="mt-3 space-y-1">
                <h3 className="font-bold text-white truncate">{game.nameAr}</h3>
                <p className="text-xs text-slate-400 truncate">{game.nameEn}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-amber-400 font-semibold">
                    {game.executionTime}
                  </span>
                  <span className="rounded-lg bg-blue-600/30 px-2.5 py-1 text-[11px] font-bold text-blue-200">
                    اشحن الآن
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Hot Offers */}
      {hotPackages.length > 0 && (
        <section className="mx-auto max-w-7xl px-4">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
              <Flame className="h-6 w-6 text-amber-400" /> عروض حصرية وباقات مميزة
            </h2>
            <Link href="/offers" className="text-sm text-sky-400 hover:underline">
              كل العروض
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {hotPackages.map((pkg) => (
              <Link
                key={pkg.id}
                href={`/games/${pkg.game.slug}`}
                className="luxury-glass neon-border-hover rounded-2xl p-4 flex items-center gap-3"
              >
                <img src={pkg.imageUrl} alt={pkg.nameEn} className="h-14 w-14 rounded-xl object-cover" />
                <div className="min-w-0">
                  <p className="text-xs text-amber-400 font-bold">{pkg.game.nameAr}</p>
                  <p className="text-sm font-extrabold text-white truncate">{pkg.nameAr}</p>
                  {Number(pkg.discountPct) > 0 && (
                    <span className="inline-block mt-1 rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                      خصم {Number(pkg.discountPct)}%
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Most Topped-Up */}
      {mostTopped.length > 0 && (
        <section className="mx-auto max-w-7xl px-4">
          <h2 className="mb-6 text-2xl font-extrabold text-white">الألعاب الأكثر شحناً</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {mostTopped.map((game) => (
              <Link
                key={game.id}
                href={`/games/${game.slug}`}
                className="luxury-glass neon-border-hover flex items-center gap-3 rounded-2xl p-3"
              >
                <img
                  src={game.imageUrl}
                  alt={game.nameEn}
                  loading="lazy"
                  className="h-14 w-14 rounded-xl object-cover"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate">{game.nameAr}</h3>
                  <p className="text-xs text-sky-400 truncate">{game.nameEn}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Digital Cards */}
      {digitalCards.length > 0 && (
        <section className="mx-auto max-w-7xl px-4">
          <h2 className="mb-6 text-2xl font-extrabold text-white">البطاقات الرقمية</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {digitalCards.map((card) => (
              <Link
                key={card.id}
                href={`/games/${card.slug}`}
                className="luxury-glass neon-border-hover rounded-2xl p-4"
              >
                <img
                  src={card.imageUrl}
                  alt={card.nameEn}
                  loading="lazy"
                  className="h-32 w-full rounded-xl object-cover mb-3"
                />
                <h3 className="font-bold text-white truncate">{card.nameAr}</h3>
                <p className="text-xs text-slate-400 mt-1">{card.executionTime}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Platform Guarantees */}
      <section className="mx-auto max-w-7xl px-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Shield, title: "حماية كاملة للطلبات", desc: "تشفير ومراجعة دقيقة ومنع تكرار العمليات." },
            { icon: CreditCard, title: "دفع سوري وعالمي", desc: "شام كاش، سيريتيل كاش، MTN كاش، وتحويل بنكي." },
            { icon: Coins, title: "كريبتو مباشر بدون وسطاء", desc: "USDT (TRC20) و USDC بتحقق بلوكشين فوري." },
            { icon: Headphones, title: "دعم فني وتذاكر", desc: "فريق دعم متاح لمتابعة طلباتك واستفساراتك." },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="luxury-glass rounded-2xl p-5 space-y-2">
                <Icon className="h-6 w-6 text-sky-400" />
                <h3 className="font-bold text-white text-sm">{f.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
