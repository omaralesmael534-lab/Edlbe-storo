import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentSession } from "@/lib/auth/jwt";
import { hasPermission } from "@/lib/auth/rbac";

const createGameSchema = z.object({
  slug: z.string().min(2).max(60),
  nameAr: z.string().min(2),
  nameEn: z.string().min(2),
  nameTr: z.string().min(2),
  imageUrl: z.string().min(1),
  descriptionAr: z.string().default(""),
  descriptionEn: z.string().default(""),
  descriptionTr: z.string().default(""),
  instructionsAr: z.string().default(""),
  instructionsEn: z.string().default(""),
  instructionsTr: z.string().default(""),
  executionTime: z.string().default("1 - 3 mins"),
  profitMarginPct: z.number().min(0).max(100).default(8),
});

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "VIEW_STATS")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const games = await prisma.game.findMany({
    include: {
      servers: true,
      packages: {
        orderBy: { sortOrder: "asc" },
        include: { supplierMaps: true },
      },
    },
    orderBy: { sortOrder: "asc" },
  });
  return NextResponse.json({ games });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "MANAGE_GAMES")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createGameSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid game data", details: parsed.error.flatten() }, { status: 400 });
  }

  const game = await prisma.game.create({ data: parsed.data });
  await prisma.auditLog.create({
    data: {
      actorId: session.userId,
      action: "CREATE_GAME",
      entity: "Game",
      entityId: game.id,
      details: { slug: game.slug },
    },
  });

  return NextResponse.json({ game }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "MANAGE_GAMES")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === "TOGGLE_GAME" && body.gameId) {
    const updated = await prisma.game.update({
      where: { id: String(body.gameId) },
      data: { isActive: Boolean(body.isActive) },
    });
    return NextResponse.json({ game: updated });
  }

  if (body.action === "UPDATE_PACKAGE" && body.packageId) {
    const baseCostUsd = Number(body.baseCostUsd ?? body.basePriceUsd);
    const discountPct = Number(body.discountPct ?? 0);
    if (!baseCostUsd || baseCostUsd <= 0) {
      return NextResponse.json({ error: "Invalid price" }, { status: 400 });
    }
    const updated = await prisma.package.update({
      where: { id: String(body.packageId) },
      data: {
        baseCostUsd,
        discountPct: Math.max(0, Math.min(90, discountPct)),
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : undefined,
      },
    });

    const supplierCode = String(body.supplierProductCode ?? body.supplierProductId ?? "").trim();
    if (supplierCode) {
      const primarySupplier = await prisma.supplier.findFirst({
        orderBy: { priority: "asc" },
      });
      if (primarySupplier) {
        await prisma.supplierProductMap.upsert({
          where: {
            packageId_supplierId: {
              packageId: updated.id,
              supplierId: primarySupplier.id,
            },
          },
          update: {
            supplierProductCode: supplierCode,
            supplierCostUsd: baseCostUsd,
          },
          create: {
            packageId: updated.id,
            supplierId: primarySupplier.id,
            supplierProductCode: supplierCode,
            supplierCostUsd: baseCostUsd,
          },
        });
      }
    }

    return NextResponse.json({ package: updated });
  }

  if (body.action === "CREATE_PACKAGE" && body.gameId) {
    const baseCostUsd = Number(body.baseCostUsd ?? body.basePriceUsd);
    const nameAr = String(body.nameAr || "").trim();
    if (!nameAr || !baseCostUsd || baseCostUsd <= 0) {
      return NextResponse.json({ error: "Package name and price required" }, { status: 400 });
    }

    const parentGame = await prisma.game.findUnique({
      where: { id: String(body.gameId) },
      select: { imageUrl: true },
    });
    if (!parentGame) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    const parsedAmount = Number(body.amount) || Number(nameAr.match(/\d+/)?.[0]) || 1;
    const unit = String(body.unit || "Units").trim() || "Units";
    const imageUrl = String(body.imageUrl || parentGame.imageUrl);

    const created = await prisma.package.create({
      data: {
        gameId: String(body.gameId),
        nameAr,
        nameEn: String(body.nameEn || nameAr),
        nameTr: String(body.nameTr || nameAr),
        amount: parsedAmount,
        unit,
        imageUrl,
        baseCostUsd,
        discountPct: Number(body.discountPct ?? 0),
      },
    });

    const supplierCode = String(body.supplierProductCode ?? body.supplierProductId ?? "").trim();
    if (supplierCode) {
      const primarySupplier = await prisma.supplier.findFirst({
        orderBy: { priority: "asc" },
      });
      if (primarySupplier) {
        await prisma.supplierProductMap.create({
          data: {
            packageId: created.id,
            supplierId: primarySupplier.id,
            supplierProductCode: supplierCode,
            supplierCostUsd: baseCostUsd,
          },
        });
      }
    }

    return NextResponse.json({ package: created }, { status: 201 });
  }

  return NextResponse.json({ error: "Unknown game action" }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session || !hasPermission(session.role, "MANAGE_GAMES")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  await prisma.game.delete({ where: { id } });
  await prisma.auditLog.create({
    data: { actorId: session.userId, action: "DELETE_GAME", entity: "Game", entityId: id },
  });
  return NextResponse.json({ ok: true });
}
