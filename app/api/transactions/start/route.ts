import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startTransactionSchema } from "@/schemas/wallet.schema";

class StartError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function cancelAndRelease(transactionId: string) {
  await prisma.$transaction(async (tx) => {
    const transaction = await tx.transaction.findUnique({
      where: { id: transactionId },
      select: {
        id: true,
        userId: true,
        reservationActive: true,
        reservedAmountCents: true,
      },
    });
    if (!transaction) return;

    if (
      transaction.reservationActive &&
      transaction.userId &&
      transaction.reservedAmountCents
    ) {
      const wallet = await tx.wallet.findUnique({
        where: { userId: transaction.userId },
      });
      if (wallet) {
        const releasedCents = Math.min(
          transaction.reservedAmountCents,
          wallet.reservedBalanceCents,
        );
        const updatedWallet = await tx.wallet.update({
          where: { id: wallet.id },
          data: {
            reservedBalanceCents: { decrement: releasedCents },
          },
        });
        await tx.walletEntry.create({
          data: {
            walletId: wallet.id,
            type: "RESERVATION_RELEASE",
            amountCents: 0,
            reservedDeltaCents: -releasedCents,
            balanceAfterCents: updatedWallet.balanceCents,
            reservedAfterCents: updatedWallet.reservedBalanceCents,
            description: "Reserva liberada: recarga não iniciada",
            transactionId,
            idempotencyKey: `charge-release:${transactionId}:start-failed`,
          },
        });
      }
    }

    await tx.transaction.update({
      where: { id: transactionId },
      data: { paymentStatus: "CANCELLED", reservationActive: false },
    });
  });
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { error: "Sessão inválida ou expirada." },
      { status: 401 },
    );
  }

  const parsed = startTransactionSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );
  }

  if (parsed.data.paymentType === "CARD") {
    return NextResponse.json(
      {
        error:
          "Pagamento com cartão estará disponível após a etapa de pré-autorização.",
      },
      { status: 501 },
    );
  }

  const chargePoint = await prisma.chargePoint.findUnique({
    where: parsed.data.publicCode
      ? { publicCode: parsed.data.publicCode }
      : { chargeBoxId: parsed.data.chargeBoxId! },
    include: {
      connectors: {
        where: { connectorId: parsed.data.connectorId },
        take: 1,
      },
      pricingProfile: {
        select: { pricePerKwhCents: true, costPerKwhCents: true },
      },
    },
  });
  const connector = chargePoint?.connectors[0];
  if (!chargePoint?.isRegistered || !chargePoint.isActive || !connector) {
    return NextResponse.json(
      { error: "Carregador ou conector não encontrado." },
      { status: 404 },
    );
  }
  // Com o cabo plugado o carregador fica em "Preparing", salvo como OCCUPIED.
  // Recargas simultâneas são barradas pela transação PENDING e pelo carregador.
  if (connector.status === "UNAVAILABLE" || connector.status === "FAULTED") {
    return NextResponse.json(
      { error: "Este conector não está disponível." },
      { status: 409 },
    );
  }
  if (!chargePoint.pricingProfile) {
    return NextResponse.json(
      { error: "Este carregador ainda não possui preço configurado." },
      { status: 422 },
    );
  }

  const chargingTestMode = process.env.CHARGING_TEST_MODE === "true";
  let transaction;
  try {
    transaction = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.transaction.findFirst({
          where: {
            paymentStatus: "PENDING",
            OR: [{ userId: user.id }, { connectorId: connector.id }],
          },
          select: { id: true },
        });
        if (existing) {
          throw new StartError(
            "Já existe uma recarga em andamento para este usuário ou conector.",
            409,
          );
        }

        const wallet = await tx.wallet.upsert({
          where: { userId: user.id },
          create: { userId: user.id },
          update: {},
        });
        const availableCents =
          wallet.balanceCents - wallet.reservedBalanceCents;
        const reservationCents = chargingTestMode
          ? 0
          : (parsed.data.limitCents ?? availableCents);
        if (!chargingTestMode &&
            (reservationCents <= 0 || availableCents < reservationCents)) {
          throw new StartError(
            "Saldo disponível insuficiente para o limite escolhido.",
            402,
          );
        }

        const created = await tx.transaction.create({
          data: {
            connectorId: connector.id,
            userId: user.id,
            paymentType: "WALLET",
            startTimestamp: new Date(),
            reservedAmountCents: reservationCents,
            reservationActive: !chargingTestMode,
          },
        });
        if (chargingTestMode) return created;
        const updatedWallet = await tx.wallet.update({
          where: { id: wallet.id },
          data: {
            reservedBalanceCents: { increment: reservationCents },
          },
        });
        await tx.walletEntry.create({
          data: {
            walletId: wallet.id,
            type: "CHARGE_RESERVATION",
            amountCents: 0,
            reservedDeltaCents: reservationCents,
            balanceAfterCents: updatedWallet.balanceCents,
            reservedAfterCents: updatedWallet.reservedBalanceCents,
            description: `Reserva para ${chargePoint.description || chargePoint.chargeBoxId}`,
            transactionId: created.id,
            idempotencyKey: `charge-reservation:${created.id}`,
          },
        });
        return created;
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    if (error instanceof StartError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    console.error("POST /api/transactions/start reserve", error);
    return NextResponse.json(
      { error: "Não foi possível reservar o saldo." },
      { status: 409 },
    );
  }

  const serviceUrl = process.env.OCPP_SERVICE_URL?.replace(/\/$/, "");
  const secret = process.env.OCPP_SERVICE_SECRET;
  if (!serviceUrl || !secret) {
    await cancelAndRelease(transaction.id);
    return NextResponse.json(
      { error: "Serviço do carregador não configurado." },
      { status: 503 },
    );
  }

  try {
    const response = await fetch(`${serviceUrl}/control/remote-start`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": secret,
      },
      body: JSON.stringify({
        chargeBoxId: chargePoint.chargeBoxId,
        connectorId: parsed.data.connectorId,
        // OCPP 1.6 limita o idTag a 20 caracteres; o cuid do usuário tem 25.
        idTag: transaction.uuid.replaceAll("-", "").slice(0, 20),
      }),
    });
    const result = (await response.json().catch(() => ({}))) as {
      status?: string;
      error?: string;
    };
    if (!response.ok || result.status !== "Accepted") {
      throw new Error(result.error || "Comando rejeitado pelo carregador.");
    }
    return NextResponse.json(transaction, { status: 201 });
  } catch (error) {
    await cancelAndRelease(transaction.id);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Não foi possível iniciar a recarga.",
      },
      { status: 503 },
    );
  }
}
