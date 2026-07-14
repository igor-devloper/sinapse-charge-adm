import { NextResponse } from "next/server";

import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getMercadoPagoClients } from "@/lib/mercadopago";

function paymentIdFrom(body: unknown, url: string) {
  if (body && typeof body === "object") {
    const value = body as { data?: { id?: unknown }; id?: unknown };
    const id = value.data?.id ?? value.id;
    if (typeof id === "string" || typeof id === "number") return String(id);
  }
  return (
    new URL(url).searchParams.get("data.id") ||
    new URL(url).searchParams.get("id")
  );
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const paymentId = paymentIdFrom(body, request.url);
    if (!paymentId) {
      return NextResponse.json(
        { error: "Notificação sem pagamento." },
        { status: 400 },
      );
    }

    // A notificação nunca é a fonte da verdade: buscamos o pagamento no MP.
    const payment = await getMercadoPagoClients().payment.get({
      id: paymentId,
    });
    if (payment.status !== "approved") {
      return NextResponse.json({ received: true, credited: false });
    }

    const metadata = payment.metadata as Record<string, unknown> | undefined;
    const userId =
      typeof metadata?.userId === "string"
        ? metadata.userId
        : typeof metadata?.user_id === "string"
          ? metadata.user_id
          : null;
    const amountCents =
      typeof payment.transaction_amount === "number"
        ? Math.round(payment.transaction_amount * 100)
        : 0;
    const feeDetails = (payment as { fee_details?: Array<{ amount?: number }> })
      .fee_details;
    const providerFeeCents = Math.round(
      (feeDetails ?? []).reduce(
        (total, fee) =>
          total + (typeof fee.amount === "number" ? fee.amount : 0),
        0,
      ) * 100,
    );

    if (!userId || amountCents <= 0) {
      return NextResponse.json(
        { error: "Pagamento confirmado sem metadados válidos." },
        { status: 422 },
      );
    }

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

    return NextResponse.json({ received: true, credited: true });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json({
        received: true,
        credited: false,
        duplicate: true,
      });
    }
    console.error("POST /api/webhooks/mercadopago", error);
    return NextResponse.json(
      { error: "Não foi possível processar a notificação." },
      { status: 500 },
    );
  }
}
