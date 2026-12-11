import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/components/layout/StoreProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "edlbe-store | Global Gaming Top-Up & Digital Cards Platform",
  description:
    "Instant gaming top-up for PUBG Mobile, Free Fire, Mobile Legends, Jawaker, Call of Duty Mobile, Clash of Clans, eFootball & FC Mobile. Sham Cash, Syriatel Cash & direct USDT/USDC.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="dark">
      <body className="min-h-screen bg-[#06060b] text-slate-100 antialiased">
        <StoreProvider>
          <Navbar />
          <main className="min-h-[75vh]">{children}</main>
          <Footer />
        </StoreProvider>
      </body>
    </html>
  );
}
