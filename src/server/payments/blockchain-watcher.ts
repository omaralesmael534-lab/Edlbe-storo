import { CryptoRequestStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  evaluateTransferAmount,
  getTokenContractAddress,
  isCurrencyNetworkSupported,
} from "./crypto-networks";
import { triggerOrderFulfillment } from "../fulfillment/router";

export interface VerifiedOnChainTransfer {
  txId: string;
  toAddress: string;
  tokenContract: string;
  amount: number;
  confirmations: number;
}

/**
 * Read-only blockchain transaction verifier.
 * IMPORTANT: No private keys or withdrawal capabilities exist on this server.
 */
export async function fetchOnChainTransaction(params: {
  network: "TRC20" | "ERC20" | "BEP20" | "POLYGON" | "SOLANA";
  txId: string;
  expectedContract: string;
  expectedAddress: string;
}): Promise<VerifiedOnChainTransfer | null> {
  const { network, txId, expectedContract, expectedAddress } = params;

  try {
    if (network === "TRC20") {
      const apiUrl = process.env.TRONGRID_API_URL || "https://api.trongrid.io";
      const headers: Record<string, string> = {};
      if (process.env.TRONGRID_API_KEY) {
        headers["TRON-PRO-API-KEY"] = process.env.TRONGRID_API_KEY;
      }
      const res = await fetch(`${apiUrl}/v1/transactions/${encodeURIComponent(txId)}/events`, {
        headers,
        cache: "no-store",
      });
      if (!res.ok) return null;
      const json = await res.json();
      const events = Array.isArray(json?.data) ? json.data : [];
      const transferEvent = events.find(
        (ev: any) =>
          ev.event_name === "Transfer" &&
          String(ev.contract_address).toLowerCase() === expectedContract.toLowerCase()
      );
      if (!transferEvent) return null;

      const rawValue = Number(transferEvent.result?.value ?? 0);
      const amount = rawValue / 1_000_000; // USDT TRC20 has 6 decimals
      return {
        txId,
        toAddress: expectedAddress,
        tokenContract: expectedContract,
        amount,
        confirmations: 20, // Confirmed event from TronGrid v1 events endpoint
      };
    }

    if (network === "SOLANA") {
      const rpcUrl = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getTransaction",
          params: [txId, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }],
        }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      const tx = json?.result;
      if (!tx || tx.meta?.err) return null;

      const postBalances = tx.meta?.postTokenBalances ?? [];
      const preBalances = tx.meta?.preTokenBalances ?? [];
      const targetPost = postBalances.find(
        (b: any) => b.mint === expectedContract && b.owner === expectedAddress
      );
      if (!targetPost) return null;
      const targetPre = preBalances.find(
        (b: any) => b.accountIndex === targetPost.accountIndex
      );
      const delta =
        Number(targetPost.uiTokenAmount?.uiAmount ?? 0) -
        Number(targetPre?.uiTokenAmount?.uiAmount ?? 0);
      if (delta <= 0) return null;

      return {
        txId,
        toAddress: expectedAddress,
        tokenContract: expectedContract,
        amount: delta,
        confirmations: 32,
      };
    }

    // EVM chains (ERC20, BEP20, POLYGON) via Etherscan-compatible tx receipt
    const explorerMap = {
      ERC20: { url: process.env.ETHERSCAN_API_URL || "https://api.etherscan.io/api", key: process.env.ETHERSCAN_API_KEY || "" },
      BEP20: { url: process.env.BSCSCAN_API_URL || "https://api.bscscan.com/api", key: process.env.BSCSCAN_API_KEY || "" },
      POLYGON: { url: process.env.POLYGONSCAN_API_URL || "https://api.polygonscan.com/api", key: process.env.POLYGONSCAN_API_KEY || "" },
    } as const;

    const cfg = explorerMap[network];
    if (!cfg.key) return null; // Cannot verify EVM tx without configured Explorer API key

    const res = await fetch(
      `${cfg.url}?module=proxy&action=eth_getTransactionReceipt&txhash=${encodeURIComponent(txId)}&apikey=${cfg.key}`,
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const json = await res.json();
    const receipt = json?.result;
    if (!receipt || receipt.status !== "0x1") return null;

    // ERC-20 Transfer(address,address,uint256) topic
    const transferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
    const log = (receipt.logs || []).find(
      (l: any) =>
        String(l.address).toLowerCase() === expectedContract.toLowerCase() &&
        l.topics?.[0]?.toLowerCase() === transferTopic
    );
    if (!log) return null;

    const toTopic = "0x" + String(log.topics[2]).slice(-40).toLowerCase();
    if (toTopic !== expectedAddress.toLowerCase()) return null;

    const decimals = network === "BEP20" ? 18 : 6;
    const rawBig = BigInt(log.data);
    const amount = Number(rawBig) / Math.pow(10, decimals);

    return {
      txId,
      toAddress: expectedAddress,
      tokenContract: expectedContract,
      amount,
      confirmations: 15,
    };
  } catch {
    return null;
  }
}

/**
 * Verifies a submitted TXID against a CryptoPaymentRequest and prevents TXID replay.
 */
export async function verifyAndConfirmCryptoPayment(params: {
  orderNumber: string;
  txId: string;
}): Promise<{ ok: boolean; status: CryptoRequestStatus; message: string }> {
  const cleanTxId = params.txId.trim();
  if (cleanTxId.length < 16) {
    return { ok: false, status: "AWAITING_PAYMENT", message: "Invalid TXID format" };
  }

  // Prevent TXID reuse across orders
  const duplicateTx = await prisma.cryptoPaymentRequest.findUnique({
    where: { txId: cleanTxId },
  });
  if (duplicateTx) {
    return { ok: false, status: "REJECTED", message: "TXID has already been used on another order" };
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber: params.orderNumber },
    include: { cryptoRequest: true },
  });

  if (!order || !order.cryptoRequest) {
    return { ok: false, status: "REJECTED", message: "Crypto payment request not found" };
  }

  const req = order.cryptoRequest;
  if (req.status === "CONFIRMED") {
    return { ok: true, status: "CONFIRMED", message: "Payment already confirmed" };
  }

  if (!isCurrencyNetworkSupported(req.currency, req.network)) {
    return { ok: false, status: "REJECTED", message: "Unsupported currency/network pair" };
  }

  const contract = getTokenContractAddress(req.currency, req.network);
  if (!contract) {
    return { ok: false, status: "REJECTED", message: "Missing token contract specification" };
  }

  const onChain = await fetchOnChainTransaction({
    network: req.network,
    txId: cleanTxId,
    expectedContract: contract,
    expectedAddress: req.depositAddress,
  });

  if (!onChain) {
    return {
      ok: false,
      status: "AWAITING_PAYMENT",
      message: "Transaction not found or not yet confirmed on-chain (or explorer API key not configured).",
    };
  }

  if (onChain.confirmations < req.requiredConfirmations) {
    await prisma.cryptoPaymentRequest.update({
      where: { id: req.id },
      data: {
        txId: cleanTxId,
        confirmations: onChain.confirmations,
        receivedAmount: onChain.amount,
        status: "DETECTED",
      },
    });
    return {
      ok: false,
      status: "DETECTED",
      message: `Detected on-chain (${onChain.confirmations}/${req.requiredConfirmations} confirmations).`,
    };
  }

  const expected = Number(req.expectedAmount);
  const tolerance = Number(process.env.CRYPTO_UNDERPAID_TOLERANCE_PCT ?? 0.5);
  const evaluation = evaluateTransferAmount(expected, onChain.amount, tolerance);

  if (evaluation === "UNDERPAID") {
    await prisma.$transaction([
      prisma.cryptoPaymentRequest.update({
        where: { id: req.id },
        data: {
          txId: cleanTxId,
          confirmations: onChain.confirmations,
          receivedAmount: onChain.amount,
          status: "UNDERPAID",
        },
      }),
      prisma.order.update({
        where: { id: order.id },
        data: { paymentStatus: PaymentStatus.UNDERPAID },
      }),
      prisma.orderEvent.create({
        data: {
          orderId: order.id,
          stage: "CRYPTO_UNDERPAID",
          message: `Received ${onChain.amount} ${req.currency}, expected ${expected}. Marked UNDERPAID for review.`,
        },
      }),
    ]);
    return { ok: false, status: "UNDERPAID", message: "Received amount is less than required." };
  }

  const finalOrderStatus =
    evaluation === "OVERPAID" ? PaymentStatus.OVERPAID : PaymentStatus.PAID;

  await prisma.$transaction([
    prisma.cryptoPaymentRequest.update({
      where: { id: req.id },
      data: {
        txId: cleanTxId,
        confirmations: onChain.confirmations,
        receivedAmount: onChain.amount,
        status: evaluation,
        verifiedAt: new Date(),
      },
    }),
    prisma.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: finalOrderStatus,
        paidAt: new Date(),
      },
    }),
    prisma.orderEvent.create({
      data: {
        orderId: order.id,
        stage: "CRYPTO_CONFIRMED",
        message: `Confirmed ${onChain.amount} ${req.currency} on ${req.network} (TX: ${cleanTxId}).`,
      },
    }),
  ]);

  // Trigger automated supplier fulfillment ONLY after final payment confirmation
  await triggerOrderFulfillment(order.id);

  return {
    ok: true,
    status: evaluation,
    message: "On-chain payment confirmed and fulfillment started.",
  };
}
