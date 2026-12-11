import { NextRequest, NextResponse } from "next/server";
import { SupplierAdapterType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/auth/jwt";
import { hasPermission } from "@/lib/auth/rbac";
import { encryptSensitive, decryptSensitive } from "@/lib/crypto/encryption";
import { getMooGoldBalance, listMooGoldProducts } from "@/server/fulfillment/moogold-adapter";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "MANAGE_SUPPLIERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const suppliers = await prisma.supplier.findMany({
    select: {
      id: true,
      name: true,
      adapterType: true,
      baseUrl: true,
      priority: true,
      isEnabled: true,
      healthStatus: true,
      lastCheckedAt: true,
      createdAt: true,
    },
    orderBy: { priority: "asc" },
  });

  return NextResponse.json({ suppliers });
}

const supplierSchema = z.object({
  name: z.string().min(2).max(80),
  adapterType: z.nativeEnum(SupplierAdapterType).default("GENERIC_REST"),
  baseUrl: z.string().url(),
  apiKey: z.string().optional(),
  apiSecret: z.string().optional(),
  webhookSecret: z.string().optional(),
  priority: z.number().int().min(1).max(100).default(10),
  isEnabled: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "MANAGE_SUPPLIERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = supplierSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid supplier payload" }, { status: 400 });
  }

  const s = parsed.data;
  const supplier = await prisma.supplier.upsert({
    where: { name: s.name },
    update: {
      adapterType: s.adapterType,
      baseUrl: s.baseUrl,
      priority: s.priority,
      isEnabled: s.isEnabled,
      ...(s.apiKey ? { apiKeyEncrypted: encryptSensitive(s.apiKey) } : {}),
      ...(s.apiSecret ? { apiSecretEncrypted: encryptSensitive(s.apiSecret) } : {}),
      ...(s.webhookSecret ? { webhookSecretEnc: encryptSensitive(s.webhookSecret) } : {}),
    },
    create: {
      name: s.name,
      adapterType: s.adapterType,
      baseUrl: s.baseUrl,
      priority: s.priority,
      isEnabled: s.isEnabled,
      apiKeyEncrypted: s.apiKey ? encryptSensitive(s.apiKey) : null,
      apiSecretEncrypted: s.apiSecret ? encryptSensitive(s.apiSecret) : null,
      webhookSecretEnc: s.webhookSecret ? encryptSensitive(s.webhookSecret) : null,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.userId,
      action: "UPSERT_SUPPLIER",
      entity: "Supplier",
      entityId: supplier.id,
      details: { name: supplier.name, priority: supplier.priority },
    },
  });

  return NextResponse.json({ id: supplier.id, name: supplier.name }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "MANAGE_SUPPLIERS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const supplier = await prisma.supplier.findUnique({ where: { id: String(body.supplierId || "") } });
  if (!supplier) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });

  if (supplier.adapterType === "MOOGOLD") {
    if (!supplier.apiKeyEncrypted || !supplier.apiSecretEncrypted) {
      return NextResponse.json({ ok: false, error: "Partner ID and Secret Key required" }, { status: 400 });
    }
    const creds = {
      baseUrl: supplier.baseUrl,
      partnerId: decryptSensitive(supplier.apiKeyEncrypted),
      secretKey: decryptSensitive(supplier.apiSecretEncrypted),
    };
    if (body.action === "LIST_PRODUCTS") {
      const res = await listMooGoldProducts(creds, Number(body.categoryId ?? 50));
      return NextResponse.json(res);
    }
    const bal = await getMooGoldBalance(creds);
    await prisma.supplier.update({
      where: { id: supplier.id },
      data: { healthStatus: bal.ok ? "HEALTHY" : "ERROR", lastCheckedAt: new Date() },
    });
    return NextResponse.json(bal);
  }
  return NextResponse.json({ ok: true });
}
