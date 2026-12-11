import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.APP_URL || "https://edlbe-store.com";
  const slugs = [
    "pubg-mobile",
    "free-fire",
    "mobile-legends",
    "call-of-duty-mobile",
    "efootball",
    "ea-sports-fc-mobile",
    "clash-of-clans",
    "jawaker",
    "valorant",
    "league-of-legends",
    "genshin-impact",
    "honkai-star-rail",
    "brawl-stars",
    "clash-royale",
    "fortnite",
    "roblox",
  ];

  return [
    { url: base, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${base}/games`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    ...slugs.map((slug) => ({
      url: `${base}/games/${slug}`,
      lastModified: new Date(),
      changeFrequency: "daily" as const,
      priority: 0.85,
    })),
  ];
}
