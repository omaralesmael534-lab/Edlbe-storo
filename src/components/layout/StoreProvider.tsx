"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { SupportedLocale, isRtlLocale, translations } from "@/lib/i18n/translations";

export type CurrencyCode = "USD" | "SYP" | "TRY" | "SAR" | "AED" | "EUR" | "USDT" | "USDC";
export type CountryCode = "SY" | "TR" | "SA" | "AE" | "EU" | "GLOBAL";

export const COUNTRIES: { code: CountryCode; labelAr: string; labelEn: string; defaultCurrency: CurrencyCode; defaultLocale?: SupportedLocale }[] = [
  { code: "SY", labelAr: "🇸🇾 سوريا", labelEn: "🇸🇾 Syria", defaultCurrency: "SYP", defaultLocale: "ar" },
  { code: "TR", labelAr: "🇹🇷 تركيا", labelEn: "🇹🇷 Turkey", defaultCurrency: "TRY", defaultLocale: "tr" },
  { code: "SA", labelAr: "🇸🇦 السعودية", labelEn: "🇸🇦 Saudi Arabia", defaultCurrency: "SAR", defaultLocale: "ar" },
  { code: "AE", labelAr: "🇦🇪 الإمارات", labelEn: "🇦🇪 UAE", defaultCurrency: "AED", defaultLocale: "ar" },
  { code: "EU", labelAr: "🇪🇺 أوروبا", labelEn: "🇪🇺 Europe", defaultCurrency: "EUR", defaultLocale: "en" },
  { code: "GLOBAL", labelAr: "🌍 عالمي", labelEn: "🌍 Global", defaultCurrency: "USD", defaultLocale: "en" },
];

export interface CartItem {
  packageId: string;
  gameSlug: string;
  gameName: string;
  packageName: string;
  serverId?: string;
  serverName?: string;
  playerId: string;
  priceUsd: number;
  imageUrl: string;
  quantity: number;
}

interface StoreContextValue {
  locale: SupportedLocale;
  setLocale: (l: SupportedLocale) => void;
  t: (key: string) => string;
  isRtl: boolean;
  country: CountryCode;
  setCountry: (c: CountryCode) => void;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  rates: Record<CurrencyCode, number>;
  formatPrice: (usdAmount: number) => string;
  theme: "dark" | "light";
  toggleTheme: () => void;
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (packageId: string, playerId: string) => void;
  clearCart: () => void;
}

const DEFAULT_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  SYP: 14500,
  TRY: 34.5,
  SAR: 3.75,
  AED: 3.67,
  EUR: 0.92,
  USDT: 1,
  USDC: 1,
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>("ar");
  const [country, setCountryState] = useState<CountryCode>("SY");
  const [currency, setCurrencyState] = useState<CurrencyCode>("USD");
  const [rates, setRates] = useState<Record<CurrencyCode, number>>(DEFAULT_RATES);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    const savedCart = localStorage.getItem("edlbe_cart");
    if (savedCart) {
      try { setCart(JSON.parse(savedCart)); } catch {}
    }
    const savedLocale = localStorage.getItem("edlbe_locale") as SupportedLocale | null;
    if (savedLocale && (savedLocale === "ar" || savedLocale === "en" || savedLocale === "tr")) {
      setLocaleState(savedLocale);
    }
    const savedCountry = localStorage.getItem("edlbe_country") as CountryCode | null;
    if (savedCountry && COUNTRIES.some((c) => c.code === savedCountry)) {
      setCountryState(savedCountry);
    }
    const savedCurrency = localStorage.getItem("edlbe_currency") as CurrencyCode | null;
    if (savedCurrency && savedCurrency in DEFAULT_RATES) {
      setCurrencyState(savedCurrency);
    }
    const savedTheme = localStorage.getItem("edlbe_theme") as "dark" | "light" | null;
    if (savedTheme === "dark" || savedTheme === "light") {
      setTheme(savedTheme);
    }

    fetch("/api/currencies")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.currencies)) {
          const next = { ...DEFAULT_RATES };
          for (const c of data.currencies) {
            if (c.code in next) next[c.code as CurrencyCode] = Number(c.rateToUsd);
          }
          setRates(next);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.dir = isRtlLocale(locale) ? "rtl" : "ltr";
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const setLocale = (l: SupportedLocale) => {
    setLocaleState(l);
    localStorage.setItem("edlbe_locale", l);
  };

  const setCurrency = (c: CurrencyCode) => {
    setCurrencyState(c);
    localStorage.setItem("edlbe_currency", c);
  };

  const setCountry = (code: CountryCode) => {
    setCountryState(code);
    localStorage.setItem("edlbe_country", code);
    const match = COUNTRIES.find((c) => c.code === code);
    if (match) {
      setCurrency(match.defaultCurrency);
    }
  };

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("edlbe_theme", next);
      return next;
    });
  };

  const t = (key: string) => translations[locale]?.[key] ?? key;

  const formatPrice = (usdAmount: number) => {
    const rate = rates[currency] ?? 1;
    const val = usdAmount * rate;
    if (currency === "SYP") return `${Math.round(val).toLocaleString()} SYP`;
    if (currency === "TRY") return `₺${val.toFixed(2)}`;
    if (currency === "SAR") return `${val.toFixed(2)} ر.س`;
    if (currency === "AED") return `${val.toFixed(2)} د.إ`;
    if (currency === "EUR") return `€${val.toFixed(2)}`;
    if (currency === "USDT" || currency === "USDC") return `${val.toFixed(2)} ${currency}`;
    return `$${val.toFixed(2)}`;
  };

  const persistCart = (next: CartItem[]) => {
    setCart(next);
    localStorage.setItem("edlbe_cart", JSON.stringify(next));
  };

  const addToCart = (item: CartItem) => {
    const idx = cart.findIndex((c) => c.packageId === item.packageId && c.playerId === item.playerId);
    if (idx >= 0) {
      const copy = [...cart];
      copy[idx].quantity += item.quantity;
      persistCart(copy);
    } else {
      persistCart([...cart, item]);
    }
  };

  const removeFromCart = (packageId: string, playerId: string) => {
    persistCart(cart.filter((c) => !(c.packageId === packageId && c.playerId === playerId)));
  };

  const clearCart = () => persistCart([]);

  return (
    <StoreContext.Provider
      value={{
        locale, setLocale, t, isRtl: isRtlLocale(locale),
        country, setCountry, currency, setCurrency, rates, formatPrice,
        theme, toggleTheme, cart, addToCart, removeFromCart, clearCart,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
