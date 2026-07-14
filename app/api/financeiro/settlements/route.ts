import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createSettlementSchema } from "@/schemas/finance.schema";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user)
    return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
  if (user.role === "DRIVER")
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const settlements = await prisma.companySettlement.findMany({
    where: user.role === "COMPANY_ADMIN" ? { companyId: user.companyId! } : {},
    include: {
      company: { select: { id: true, name: true } },
      _count: { select: { entries: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(settlements);
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user)
    return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
  if (user.role !== "PLATFORM_ADMIN")
    return NextResponse.json(
      { error: "Apenas a administração Sinapse pode criar repasses." },
      { status: 403 },
    );

  const parsed = createSettlementSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );

  try {
    const settlement = await prisma.$transaction(
      async (tx) => {
        const entries = await tx.companyFinancialEntry.findMany({
          where: {
            companyId: parsed.data.companyId,
            settlementId: null,
            createdAt: {
              gte: parsed.data.periodStart,
              lte: parsed.data.periodEnd,
            },
          },
          select: { id: true, amountCents: true },
        });
        if (entries.length === 0) throw new Error("NO_ENTRIES");
        const amountCents = entries.reduce(
          (total, entry) => total + entry.amountCents,
          0,
        );
        const created = await tx.companySettlement.create({
          data: {
            companyId: parsed.data.companyId,
            periodStart: parsed.data.periodStart,
            periodEnd: parsed.data.periodEnd,
            amountCents,
            notes: parsed.data.notes,
          },
        });
        await tx.companyFinancialEntry.updateMany({
          where: {
            id: { in: entries.map((entry) => entry.id) },
            settlementId: null,
          },
          data: { settlementId: created.id },
        });
        return created;
      },
      { isolationLevel: "Serializable" },
    );
    return NextResponse.json(settlement, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "NO_ENTRIES") {
      return NextResponse.json(
        { error: "Não há valores pendentes nesse período." },
        { status: 409 },
      );
    }
    console.error("POST /api/financeiro/settlements", error);
    return NextResponse.json(
      { error: "Não foi possível consolidar o repasse." },
      { status: 500 },
    );
  }
}
