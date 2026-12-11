export interface PriceCalculationInput {
  baseCostUsd: number;
  gameMarginPct: number;
  packageMarginPct?: number | null;
  discountPct?: number;
  regionalPrices?: Record<string, number> | null;
  countryCode?: string;
  quantity?: number;
  exchangeRateToUsd: number;
  currencyDecimals?: number;
}

export interface PriceCalculationResult {
  unitPriceUsd: number;
  subtotalUsd: number;
  discountUsd: number;
  totalUsd: number;
  totalInCurrency: number;
}

export function calculatePackagePrice(input: PriceCalculationInput): PriceCalculationResult {
  const {
    baseCostUsd,
    gameMarginPct,
    packageMarginPct,
    discountPct = 0,
    regionalPrices,
    countryCode = "SY",
    quantity = 1,
    exchangeRateToUsd,
    currencyDecimals = 2,
  } = input;

  if (baseCostUsd < 0) throw new Error("baseCostUsd cannot be negative");
  if (quantity < 1 || !Number.isInteger(quantity)) throw new Error("quantity must be >= 1");
  if (exchangeRateToUsd <= 0) throw new Error("exchangeRateToUsd must be positive");

  const effectiveMargin = packageMarginPct ?? gameMarginPct;
  let unitPriceUsd = baseCostUsd * (1 + effectiveMargin / 100);

  if (regionalPrices && typeof regionalPrices[countryCode] === "number") {
    unitPriceUsd = regionalPrices[countryCode];
  }

  const subtotalUsd = roundTo(unitPriceUsd * quantity, 4);
  const discountUsd = roundTo(subtotalUsd * (Math.max(0, Math.min(90, discountPct)) / 100), 4);
  const totalUsd = roundTo(Math.max(0, subtotalUsd - discountUsd), 4);
  const totalInCurrency = roundTo(totalUsd * exchangeRateToUsd, currencyDecimals);

  return {
    unitPriceUsd: roundTo(unitPriceUsd, 4),
    subtotalUsd,
    discountUsd,
    totalUsd,
    totalInCurrency,
  };
}

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
