import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updateSettlementSchema } from "@/schemas/finance.schema";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getUserFromRequest(request);
  if (!user)
    return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
  if (user.role !== "PLATFORM_ADMIN")
    return NextResponse.json(
      { error: "Apenas a administração Sinapse pode baixar repasses." },
      { status: 403 },
    );

  const parsed = updateSettlementSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );
  const { id } = await context.params;
  const current = await prisma.companySettlement.findUnique({ where: { id } });
  if (!current)
    return NextResponse.json(
      { error: "Repasse não encontrado." },
      { status: 404 },
    );
  if (current.status !== "PENDING")
    return NextResponse.json(
      { error: "Este repasse já foi finalizado." },
      { status: 409 },
    );

  const update = {
    status: parsed.data.status,
    paidAt: parsed.data.status === "PAID" ? new Date() : null,
    notes: parsed.data.notes ?? current.notes,
  } as const;
  const settlement =
    parsed.data.status === "CANCELLED"
      ? (
          await prisma.$transaction([
            prisma.companyFinancialEntry.updateMany({
              where: { settlementId: id },
              data: { settlementId: null },
            }),
            prisma.companySettlement.update({ where: { id }, data: update }),
          ])
        )[1]
      : await prisma.companySettlement.update({
          where: { id },
          data: update,
        });
  return NextResponse.json(settlement);
}
