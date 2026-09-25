import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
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
    include: { connector: { include: { chargePoint: true } } },
  });
  if (!transaction) {
    return NextResponse.json({ error: "Carregamento não encontrado." }, { status: 404 });
  }
  if (transaction.ocppTransactionId !== null) {
    return NextResponse.json(
      { error: "O plugue foi conectado e o carregamento já começou." },
      { status: 409 },
    );
  }

  const cancelled = await prisma.$transaction(async (tx) => {
    if (transaction.reservationActive && transaction.reservedAmountCents) {
      await tx.wallet.update({
        where: { userId: user.id },
        data: { reservedBalanceCents: { decrement: transaction.reservedAmountCents } },
      });
    }
    return tx.transaction.update({
      where: { id },
      data: { paymentStatus: "CANCELLED", reservationActive: false },
      include: { connector: { include: { chargePoint: true } } },
    });
  });

  return NextResponse.json({
    transaction: cancelled,
    holdReleased: transaction.reservationActive,
  });
}
