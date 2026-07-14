import "server-only";

import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getMercadoPagoClients } from "@/lib/mercadopago";

export class PaymentReconciliationError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function reconcilePayment(
  paymentId: string,
  expectedUserId?: string,
) {
  const payment = await getMercadoPagoClients().payment.get({ id: paymentId });
  const metadata = payment.metadata as Record<string, unknown> | undefined;
  const userId =
    typeof metadata?.userId === "string"
      ? metadata.userId
      : typeof metadata?.user_id === "string"
        ? metadata.user_id
        : null;

  if (expectedUserId && userId !== expectedUserId) {
    throw new PaymentReconciliationError(
      "Este pagamento não pertence ao usuário autenticado.",
      403,
    );
  }
  if (payment.status !== "approved") {
    return { status: payment.status ?? "pending", credited: false };
  }

  const amountCents =
    typeof payment.transaction_amount === "number"
      ? Math.round(payment.transaction_amount * 100)
      : 0;
  const providerFeeCents = Math.round(
    (payment.fee_details ?? []).reduce(
      (total, fee) => total + (typeof fee.amount === "number" ? fee.amount : 0),
      0,
    ) * 100,
  );
  if (!userId || amountCents <= 0) {
    throw new PaymentReconciliationError(
      "Pagamento aprovado sem identificação válida.",
      422,
    );
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.mercadoPagoPayment.create({
        data: {
          paymentId,
          userId,
          amountCents,
          providerFeeCents,
          netAmountCents: amountCents - providerFeeCents,
        },
      });
      const wallet = await tx.wallet.upsert({
        where: { userId },
        create: { userId, balanceCents: amountCents },
        update: { balanceCents: { increment: amountCents } },
      });
      await tx.walletEntry.create({
        data: {
          walletId: wallet.id,
          type: "PIX_CREDIT",
          amountCents,
          balanceAfterCents: wallet.balanceCents,
          reservedAfterCents: wallet.reservedBalanceCents,
          description: "Crédito adicionado via PIX",
          idempotencyKey: `pix-credit:${paymentId}`,
          mercadoPagoPaymentId: paymentId,
        },
      });
    });
    return { status: "approved", credited: true };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { status: "approved", credited: false, duplicate: true };
    }
    throw error;
  }
}
