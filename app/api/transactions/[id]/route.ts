import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
  }

  const { id } = await context.params;
  const transaction = await prisma.transaction.findFirst({
    where: { id, userId: user.id },
    // Valores internos da plataforma, que o motorista não deve ver.
    omit: { costCents: true, companyPayableCents: true, platformMarginCents: true },
    include: {
      connector: {
        select: {
          connectorId: true,
          chargePoint: {
            select: {
              chargeBoxId: true,
              description: true,
              addressStreet: true,
              addressCity: true,
              addressState: true,
              company: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });
  if (!transaction) {
    return NextResponse.json({ error: "Carregamento não encontrado." }, { status: 404 });
  }

  return NextResponse.json(transaction);
}
