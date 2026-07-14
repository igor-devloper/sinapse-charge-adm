import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";

function authorized(request: Request) {
  const secret = process.env.OCPP_SERVICE_SECRET;
  return Boolean(secret && request.headers.get("x-internal-secret") === secret);
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const ocppTransactionId = Number(body.ocppTransactionId);
  const meterStopWh = Number(body.meterStopWh);
  const reportedEnergyWh = Number(body.energyWh);
  if (!Number.isInteger(ocppTransactionId)) {
    return NextResponse.json(
      { error: "Identificador da transação inválido." },
      { status: 400 },
    );
  }

  const current = await prisma.transaction.findFirst({
    where: { ocppTransactionId },
    include: {
      connector: {
        include: {
          chargePoint: { include: { pricingProfile: true } },
        },
      },
    },
  });
  if (!current) {
    return NextResponse.json(
      { error: "Transação não encontrada." },
      { status: 404 },
    );
  }
  if (current.paymentStatus !== "PENDING") {
    return NextResponse.json({ received: true, transaction: current });
  }
  if (current.paymentType !== "WALLET") {
    return NextResponse.json(
      { error: "A captura deste meio de pagamento ainda não está disponível." },
      { status: 422 },
    );
  }

  const pricing = current.connector.chargePoint.pricingProfile;
  if (!pricing) {
    return NextResponse.json(
      { error: "Preço da recarga não configurado." },
      { status: 422 },
    );
  }

  const energyWh = Number.isFinite(meterStopWh)
    ? Math.max(0, Math.round(meterStopWh - (current.meterStartWh ?? 0)))
    : Number.isFinite(reportedEnergyWh)
      ? Math.max(0, Math.round(reportedEnergyWh))
      : 0;
  const calculatedAmountCents = Math.max(
    0,
    Math.round((energyWh * pricing.pricePerKwhCents) / 1000),
  );
  const companyPayableCents = Math.max(
    0,
    Math.round((energyWh * pricing.costPerKwhCents) / 1000),
  );

  try {
    const closed = await prisma.$transaction(
      async (tx) => {
        const transaction = await tx.transaction.findUnique({
          where: { id: current.id },
        });
        if (!transaction || transaction.paymentStatus !== "PENDING") {
          return transaction;
        }
        if (!transaction.userId) {
          throw new Error("Transação sem usuário associado.");
        }

        const wallet = await tx.wallet.findUnique({
          where: { userId: transaction.userId },
        });
        if (!wallet) throw new Error("Carteira não encontrada.");

        const reservedCents = transaction.reservationActive
          ? Math.min(
              transaction.reservedAmountCents ?? 0,
              wallet.reservedBalanceCents,
            )
          : 0;
        // A Sinapse absorve eventual excesso causado pela latência do OCPP.
        const chargedCents = Math.min(
          calculatedAmountCents,
          transaction.reservedAmountCents ?? wallet.balanceCents,
          wallet.balanceCents,
        );
        let updatedWallet = wallet;

        if (reservedCents > 0) {
          updatedWallet = await tx.wallet.update({
            where: { id: wallet.id },
            data: { reservedBalanceCents: { decrement: reservedCents } },
          });
          await tx.walletEntry.create({
            data: {
              walletId: wallet.id,
              type: "RESERVATION_RELEASE",
              amountCents: 0,
              reservedDeltaCents: -reservedCents,
              balanceAfterCents: updatedWallet.balanceCents,
              reservedAfterCents: updatedWallet.reservedBalanceCents,
              description: "Reserva liberada no encerramento da recarga",
              transactionId: transaction.id,
              idempotencyKey: `charge-release:${transaction.id}:stopped`,
            },
          });
        }

        updatedWallet = await tx.wallet.update({
          where: { id: wallet.id },
          data: { balanceCents: { decrement: chargedCents } },
        });
        await tx.walletEntry.create({
          data: {
            walletId: wallet.id,
            type: "CHARGE_DEBIT",
            amountCents: -chargedCents,
            balanceAfterCents: updatedWallet.balanceCents,
            reservedAfterCents: updatedWallet.reservedBalanceCents,
            description: `Recarga em ${current.connector.chargePoint.description || current.connector.chargePoint.chargeBoxId}`,
            transactionId: transaction.id,
            idempotencyKey: `charge-debit:${transaction.id}`,
          },
        });

        await tx.companyFinancialEntry.create({
          data: {
            companyId: current.connector.chargePoint.companyId,
            transactionId: transaction.id,
            type: "CHARGE_PAYABLE",
            amountCents: companyPayableCents,
            description: `Repasse da recarga ${transaction.uuid}`,
            idempotencyKey: `company-charge:${transaction.id}`,
          },
        });

        return tx.transaction.update({
          where: { id: transaction.id },
          data: {
            paymentStatus: "APPROVED",
            stopTimestamp: new Date(),
            energyWh,
            calculatedAmountCents,
            incomeCents: chargedCents,
            costCents: companyPayableCents,
            companyPayableCents,
            platformMarginCents: chargedCents - companyPayableCents,
            reservationActive: false,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );

    return NextResponse.json({ received: true, transaction: closed });
  } catch (error) {
    console.error("POST /api/transactions/stop", error);
    return NextResponse.json(
      { error: "Não foi possível fechar financeiramente a recarga." },
      { status: 500 },
    );
  }
}
