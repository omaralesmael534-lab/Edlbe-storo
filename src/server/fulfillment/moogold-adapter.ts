import crypto from "crypto";

export interface MooGoldCredentials {
  baseUrl: string;
  partnerId: string;
  secretKey: string;
}

export interface MooGoldHeaderResult {
  Authorization: string;
  timestamp: string;
  auth: string;
  "Content-Type": string;
}

/**
 * Generates MooGold v1 API headers per official OpenAPI spec:
 * - Authorization: Basic base64(partnerId:secretKey)
 * - timestamp: UNIX epoch seconds
 * - auth: HMAC-SHA256(rawJsonPayload + timestamp + path, secretKey)
 */
export function buildMooGoldHeaders(params: {
  rawPayload: string;
  path: string;
  partnerId: string;
  secretKey: string;
  timestamp?: string;
}): MooGoldHeaderResult {
  const ts = params.timestamp ?? Math.floor(Date.now() / 1000).toString();
  const stringToSign = `${params.rawPayload}${ts}${params.path}`;
  const auth = crypto
    .createHmac("sha256", params.secretKey)
    .update(stringToSign)
    .digest("hex");
  const basic = Buffer.from(`${params.partnerId}:${params.secretKey}`).toString("base64");

  return {
    Authorization: `Basic ${basic}`,
    timestamp: ts,
    auth,
    "Content-Type": "application/json",
  };
}

async function callMooGold<T = any>(
  creds: MooGoldCredentials,
  path: string,
  bodyObj: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: T }> {
  const payloadObj = { path, ...bodyObj };
  const rawPayload = JSON.stringify(payloadObj);
  const headers = buildMooGoldHeaders({
    rawPayload,
    path,
    partnerId: creds.partnerId,
    secretKey: creds.secretKey,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const url = `${creds.baseUrl.replace(/\/$/, "")}/${path}`;
    const res = await fetch(url, {
      method: "POST",
      headers: headers as unknown as Record<string, string>,
      body: rawPayload,
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as T;
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

export async function getMooGoldBalance(creds: MooGoldCredentials) {
  return callMooGold(creds, "user/balance", {});
}

export async function listMooGoldProducts(creds: MooGoldCredentials, categoryId: number) {
  return callMooGold(creds, "product/list_product", { category_id: categoryId });
}

export async function getMooGoldProductDetail(creds: MooGoldCredentials, productId: string) {
  return callMooGold(creds, "product/product_detail", { product_id: productId });
}

export async function createMooGoldOrder(
  creds: MooGoldCredentials,
  params: {
    category?: number;
    variationId: string;
    quantity: number;
    playerId: string;
    serverCode?: string | null;
    partnerOrderId: string;
  }
) {
  const dataPayload: Record<string, unknown> = {
    category: params.category ?? 1,
    "product-id": params.variationId,
    quantity: params.quantity,
    "User ID": params.playerId,
  };
  if (params.serverCode) {
    dataPayload["Server"] = params.serverCode;
  }

  return callMooGold(creds, "order/create_order", {
    data: dataPayload,
    partnerOrderId: params.partnerOrderId,
  });
}

export async function getMooGoldOrderByPartnerId(
  creds: MooGoldCredentials,
  partnerOrderId: string
) {
  return callMooGold(creds, "order/order_detail_partner_id", {
    partner_order_id: partnerOrderId,
  });
}
