import { CryptoCurrency, CryptoNetwork } from "@prisma/client";

export interface NetworkSpec {
  network: CryptoNetwork;
  name: string;
  minConfirmations: number;
  explorerBaseUrl: string;
  usdtContract?: string;
  usdcContract?: string;
}

export const NETWORK_SPECS: Record<CryptoNetwork, NetworkSpec> = {
  TRC20: {
    network: "TRC20",
    name: "TRON (TRC20)",
    minConfirmations: 19,
    explorerBaseUrl: "https://tronscan.org/#/transaction/",
    usdtContract: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
  },
  ERC20: {
    network: "ERC20",
    name: "Ethereum (ERC20)",
    minConfirmations: 12,
    explorerBaseUrl: "https://etherscan.io/tx/",
    usdtContract: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    usdcContract: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
  },
  BEP20: {
    network: "BEP20",
    name: "BNB Smart Chain (BEP20)",
    minConfirmations: 15,
    explorerBaseUrl: "https://bscscan.com/tx/",
    usdtContract: "0x55d398326f99059fF775485246999027B3197955",
    usdcContract: "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d",
  },
  POLYGON: {
    network: "POLYGON",
    name: "Polygon PoS",
    minConfirmations: 32,
    explorerBaseUrl: "https://polygonscan.com/tx/",
    usdtContract: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    usdcContract: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
  },
  SOLANA: {
    network: "SOLANA",
    name: "Solana (SPL)",
    minConfirmations: 32,
    explorerBaseUrl: "https://solscan.io/tx/",
    usdtContract: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
    usdcContract: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  },
};

export const SUPPORTED_NETWORKS_BY_CURRENCY: Record<CryptoCurrency, CryptoNetwork[]> = {
  USDT: ["TRC20", "ERC20", "BEP20", "POLYGON", "SOLANA"],
  USDC: ["ERC20", "BEP20", "POLYGON", "SOLANA"],
};

export function isCurrencyNetworkSupported(
  currency: CryptoCurrency,
  network: CryptoNetwork
): boolean {
  return SUPPORTED_NETWORKS_BY_CURRENCY[currency]?.includes(network) ?? false;
}

export function getTokenContractAddress(
  currency: CryptoCurrency,
  network: CryptoNetwork
): string | null {
  if (!isCurrencyNetworkSupported(currency, network)) return null;
  const spec = NETWORK_SPECS[network];
  return currency === "USDT" ? spec.usdtContract ?? null : spec.usdcContract ?? null;
}

export type TransferMatchResult = "CONFIRMED" | "UNDERPAID" | "OVERPAID";

export function evaluateTransferAmount(
  expectedAmount: number,
  receivedAmount: number,
  underpaidTolerancePct = 0.5
): TransferMatchResult {
  const minAccepted = expectedAmount * (1 - underpaidTolerancePct / 100);
  if (receivedAmount < minAccepted) {
    return "UNDERPAID";
  }
  if (receivedAmount > expectedAmount * 1.05) {
    return "OVERPAID";
  }
  return "CONFIRMED";
}

export function buildCryptoQrPayload(params: {
  currency: CryptoCurrency;
  network: CryptoNetwork;
  address: string;
  amount: number;
}): string {
  const { network, address, amount } = params;
  if (network === "SOLANA") {
    return `solana:${address}?amount=${amount}`;
  }
  if (network === "ERC20" || network === "BEP20" || network === "POLYGON") {
    return `ethereum:${address}?value=${amount}`;
  }
  return address;
}
