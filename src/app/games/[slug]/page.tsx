import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { GameTopUpClient } from "@/components/games/GameTopUpClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const game = await prisma.game.findUnique({ where: { slug: params.slug } }).catch(() => null);
  if (!game) return { title: "Game Not Found | edlbe-store" };
  return {
    title: game.seoTitle || `${game.nameEn} (${game.nameAr}) Top-Up | edlbe-store`,
    description: game.seoDescription || game.descriptionEn,
  };
}

export default async function GameDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const game = await prisma.game
    .findUnique({
      where: { slug: params.slug },
      include: {
        servers: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        packages: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      },
    })
    .catch(() => null);

  if (!game || !game.isActive) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: game.nameEn,
    description: game.descriptionEn,
    image: game.imageUrl,
    brand: { "@type": "Brand", name: "edlbe-store" },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <GameTopUpClient game={JSON.parse(JSON.stringify(game))} />
    </>
  );
}
