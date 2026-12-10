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

  const { cancelled, holdReleased } = await prisma.$transaction(async (tx) => {
    // Reivindica a reserva de forma atômica: só quem trocar reservationActive
    // de true para false libera o saldo, então chamadas simultâneas não
    // liberam duas vezes.
    const claimed = await tx.transaction.updateMany({
      where: { id, userId: user.id, reservationActive: true },
      data: { reservationActive: false },
    });

    if (claimed.count > 0 && transaction.reservedAmountCents) {
      const wallet = await tx.wallet.findUnique({ where: { userId: user.id } });
      if (wallet) {
        const releasedCents = Math.min(
          transaction.reservedAmountCents,
          wallet.reservedBalanceCents,
        );
        const updatedWallet = await tx.wallet.update({
          where: { id: wallet.id },
          data: { reservedBalanceCents: { decrement: releasedCents } },
        });
        await tx.walletEntry.create({
          data: {
            walletId: wallet.id,
            type: "RESERVATION_RELEASE",
            amountCents: 0,
            reservedDeltaCents: -releasedCents,
            balanceAfterCents: updatedWallet.balanceCents,
            reservedAfterCents: updatedWallet.reservedBalanceCents,
            description: "Reserva liberada: recarga cancelada",
            transactionId: id,
            idempotencyKey: `charge-release:${id}:cancelled`,
          },
        });
      }
    }

    const updated = await tx.transaction.update({
      where: { id },
      data: { paymentStatus: "CANCELLED", reservationActive: false },
      include: { connector: { include: { chargePoint: true } } },
    });
    return { cancelled: updated, holdReleased: claimed.count > 0 };
  });

  return NextResponse.json({
    transaction: cancelled,
    holdReleased,
  });
}
