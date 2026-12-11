import Link from "next/link";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function OffersPage() {
  const hotPackages = await prisma.package
    .findMany({
      where: { isActive: true, isHotOffer: true },
      include: { game: true },
      take: 24,
    })
    .catch(() => []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 space-y-6">
      <h1 className="text-3xl font-black text-white">أحدث العروض والباقات المميزة</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {hotPackages.map((pkg) => (
          <Link
            key={pkg.id}
            href={`/games/${pkg.game.slug}`}
            className="luxury-glass neon-border-hover rounded-2xl p-4 space-y-2"
          >
            <img src={pkg.imageUrl} alt={pkg.nameEn} className="h-24 w-24 mx-auto rounded-xl object-cover" />
            <h2 className="font-bold text-white text-center text-sm">{pkg.game.nameAr}</h2>
            <p className="text-xs text-amber-400 text-center font-bold">{pkg.nameEn}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
