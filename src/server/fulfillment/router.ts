import { FulfillmentStatus, PaymentStatus, Supplier } from "@prisma/client";
import { prisma } from "@/lib/db";
import { decryptSensitive } from "@/lib/crypto/encryption";
import { createMooGoldOrder } from "./moogold-adapter";

export interface SupplierExecutionResult {
  success: boolean;
  supplierTxId?: string;
  rawResponse?: unknown;
  errorMessage?: string;
}

/**
 * Calls a configured external supplier REST API.
 * NEVER fabricates a successful top-up when supplier credentials are missing or API fails.
 */
async function executeSupplierApi(params: {
  supplier: Supplier;
  supplierProductCode: string;
  playerId: string;
  serverCode?: string | null;
  orderNumber: string;
  quantity: number;
}): Promise<SupplierExecutionResult> {
  const { supplier, supplierProductCode, playerId, serverCode, orderNumber, quantity } = params;

  if (supplier.adapterType === "MANUAL_QUEUE") {
    return {
      success: false,
      errorMessage: "Supplier configured for manual review queue.",
    };
  }

  if (supplier.adapterType === "MOOGOLD") {
    if (!supplier.apiKeyEncrypted || !supplier.apiSecretEncrypted) {
      return {
        success: false,
        errorMessage: "MooGold Partner ID or Secret Key is not configured in Admin.",
      };
    }
    const partnerId = decryptSensitive(supplier.apiKeyEncrypted);
    const secretKey = decryptSensitive(supplier.apiSecretEncrypted);
    const res = await createMooGoldOrder(
      { baseUrl: supplier.baseUrl || "https://moogold.com/wp-json/v1/api", partnerId, secretKey },
      {
        variationId: supplierProductCode,
        quantity,
        playerId,
        serverCode,
        partnerOrderId: orderNumber,
      }
    );
    const d: any = res.data || {};
    if (!res.ok || d.err_code) {
      return {
        success: false,
        rawResponse: d,
        errorMessage: d.err_message ? `MooGold ${d.err_code}: ${d.err_message}` : `MooGold HTTP ${res.status}`,
      };
    }
    return {
      success: true,
      supplierTxId: String(d.order_id || d.id || orderNumber),
      rawResponse: d,
    };
  }

  if (!supplier.baseUrl || !supplier.apiKeyEncrypted) {
    return {
      success: false,
      errorMessage: "Supplier API URL or API Key is not configured.",
    };
  }

  try {
    const apiKey = decryptSensitive(supplier.apiKeyEncrypted);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);

    const res = await fetch(`${supplier.baseUrl.replace(/\/$/, "")}/topup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "X-Idempotency-Key": orderNumber,
      },
      body: JSON.stringify({
        productCode: supplierProductCode,
        playerId,
        serverCode,
        quantity,
        referenceId: orderNumber,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);
    const data = await res.json().catch(() => ({}));

    if (!res.ok || data?.status === "FAILED") {
      return {
        success: false,
        rawResponse: data,
        errorMessage: data?.message || `Supplier HTTP ${res.status}`,
      };
    }

    return {
      success: true,
      supplierTxId: String(data?.transactionId || data?.orderId || ""),
      rawResponse: data,
    };
  } catch (err: any) {
    return {
      success: false,
      errorMessage: err?.message || "Network timeout calling supplier API",
    };
  }
}

/**
 * Multi-supplier routing & failover engine.
 * Enforces:
 * 1) NEVER fulfill an unpaid order.
 * 2) NEVER duplicate fulfillment on an already completed/processing order.
 * 3) Select best supplier by availability, cost, priority, and speed; failover on error.
 */
export async function triggerOrderFulfillment(orderId: string): Promise<{
  status: FulfillmentStatus;
  supplierTxId?: string;
}> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      server: true,
      package: {
        include: {
          supplierMaps: {
            where: { isAvailable: true, supplier: { isEnabled: true } },
            include: { supplier: true },
          },
        },
      },
    },
  });

  if (!order) throw new Error("Order not found");

  // Guard 1: Payment MUST be confirmed (PAID or OVERPAID)
  if (
    order.paymentStatus !== PaymentStatus.PAID &&
    order.paymentStatus !== PaymentStatus.OVERPAID
  ) {
    throw new Error("Security violation prevented: cannot fulfill unpaid order.");
  }

  // Guard 2: Idempotency lock against duplicate top-ups
  if (
    order.fulfillmentStatus === FulfillmentStatus.COMPLETED ||
    order.fulfillmentStatus === FulfillmentStatus.PROCESSING
  ) {
    return {
      status: order.fulfillmentStatus,
      supplierTxId: order.supplierTxId ?? undefined,
    };
  }

  // Atomic state transition to PROCESSING
  const locked = await prisma.order.updateMany({
    where: {
      id: order.id,
      fulfillmentStatus: { in: [FulfillmentStatus.PENDING, FulfillmentStatus.QUEUED, FulfillmentStatus.FAILED] },
    },
    data: { fulfillmentStatus: FulfillmentStatus.PROCESSING },
  });

  if (locked.count === 0) {
    return { status: order.fulfillmentStatus };
  }

  // Sort candidate suppliers: lowest cost -> highest priority (lower number) -> fastest avg speed
  const candidates = [...order.package.supplierMaps].sort((a, b) => {
    const costDiff = Number(a.supplierCostUsd) - Number(b.supplierCostUsd);
    if (Math.abs(costDiff) > 0.01) return costDiff;
    if (a.supplier.priority !== b.supplier.priority) {
      return a.supplier.priority - b.supplier.priority;
    }
    return a.avgSpeedSec - b.avgSpeedSec;
  });

  if (candidates.length === 0) {
    await prisma.$transaction([
      prisma.order.update({
        where: { id: order.id },
        data: { fulfillmentStatus: FulfillmentStatus.MANUAL_REVIEW },
      }),
      prisma.orderEvent.create({
        data: {
          orderId: order.id,
          stage: "MANUAL_REVIEW",
          message: "No enabled API supplier mapped to this package. Queued for admin review.",
        },
      }),
    ]);
    return { status: FulfillmentStatus.MANUAL_REVIEW };
  }

  let attemptNo = 0;
  for (const map of candidates) {
    attemptNo += 1;
    const result = await executeSupplierApi({
      supplier: map.supplier,
      supplierProductCode: map.supplierProductCode,
      playerId: order.playerId,
      serverCode: order.server?.code,
      orderNumber: order.orderNumber,
      quantity: order.quantity,
    });

    await prisma.fulfillmentAttempt.create({
      data: {
        orderId: order.id,
        supplierId: map.supplierId,
        attemptNo,
        status: result.success ? "SUCCESS" : "FAILED",
        supplierTxId: result.supplierTxId,
        requestPayload: {
          productCode: map.supplierProductCode,
          playerId: order.playerId,
          serverCode: order.server?.code,
        },
        responsePayload: (result.rawResponse as any) ?? undefined,
        errorMessage: result.errorMessage,
      },
    });

    if (result.success) {
      await prisma.$transaction([
        prisma.order.update({
          where: { id: order.id },
          data: {
            fulfillmentStatus: FulfillmentStatus.COMPLETED,
            supplierTxId: result.supplierTxId || "CONFIRMED",
            completedAt: new Date(),
          },
        }),
        prisma.orderEvent.create({
          data: {
            orderId: order.id,
            stage: "FULFILLMENT_COMPLETED",
            message: `Top-up completed via ${map.supplier.name} (TX: ${result.supplierTxId}).`,
          },
        }),
      ]);
      return { status: FulfillmentStatus.COMPLETED, supplierTxId: result.supplierTxId };
    }
  }

  // All suppliers failed -> move safely to MANUAL_REVIEW for admin retry
  await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: { fulfillmentStatus: FulfillmentStatus.MANUAL_REVIEW },
    }),
    prisma.orderEvent.create({
      data: {
        orderId: order.id,
        stage: "SUPPLIER_FAILOVER_EXHAUSTED",
        message: "All configured suppliers failed. Moved to manual review queue.",
      },
    }),
  ]);

  return { status: FulfillmentStatus.MANUAL_REVIEW };
}
