import { LedgerEntryType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export async function creditWallet(params: {
  userId: string;
  amountUsd: number;
  type: LedgerEntryType;
  referenceId?: string;
  description: string;
}) {
  if (params.amountUsd <= 0) {
    throw new Error("Credit amount must be positive");
  }

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.walletAccount.upsert({
      where: { userId: params.userId },
      update: {},
      create: { userId: params.userId, balanceUsd: 0 },
    });

    const newBalance = new Prisma.Decimal(wallet.balanceUsd).add(params.amountUsd);

    const updated = await tx.walletAccount.update({
      where: { id: wallet.id },
      data: { balanceUsd: newBalance },
    });

    await tx.walletLedger.create({
      data: {
        walletId: wallet.id,
        type: params.type,
        amountUsd: params.amountUsd,
        balanceAfter: newBalance,
        referenceId: params.referenceId,
        description: params.description,
      },
    });

    return updated;
  });
}

export async function debitWallet(params: {
  userId: string;
  amountUsd: number;
  type: LedgerEntryType;
  referenceId?: string;
  description: string;
}) {
  if (params.amountUsd <= 0) {
    throw new Error("Debit amount must be positive");
  }

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.walletAccount.findUnique({
      where: { userId: params.userId },
    });
    if (!wallet) {
      throw new Error("Wallet account not found");
    }

    const current = Number(wallet.balanceUsd);
    if (current < params.amountUsd) {
      throw new Error("Insufficient wallet balance");
    }

    // Atomic conditional update prevents negative balance under concurrent requests
    const result = await tx.walletAccount.updateMany({
      where: {
        id: wallet.id,
        balanceUsd: { gte: params.amountUsd },
      },
      data: {
        balanceUsd: { decrement: params.amountUsd },
      },
    });

    if (result.count === 0) {
      throw new Error("Concurrent debit prevented: insufficient balance");
    }

    const fresh = await tx.walletAccount.findUniqueOrThrow({ where: { id: wallet.id } });

    await tx.walletLedger.create({
      data: {
        walletId: wallet.id,
        type: params.type,
        amountUsd: -params.amountUsd,
        balanceAfter: fresh.balanceUsd,
        referenceId: params.referenceId,
        description: params.description,
      },
    });

    return fresh;
  });
}
