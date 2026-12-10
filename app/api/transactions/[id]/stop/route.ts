import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";

// Apenas pede ao carregador para parar. A cobrança é fechada depois, quando o
// StopTransaction chega em /api/transactions/stop.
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
    select: {
      paymentStatus: true,
      ocppTransactionId: true,
      connector: { select: { chargePoint: { select: { chargeBoxId: true } } } },
    },
  });
  if (!transaction) {
    return NextResponse.json({ error: "Carregamento não encontrado." }, { status: 404 });
  }
  if (transaction.paymentStatus !== "PENDING") {
    return NextResponse.json(
      { error: "Este carregamento já foi encerrado." },
      { status: 409 },
    );
  }
  if (transaction.ocppTransactionId === null) {
    return NextResponse.json(
      { error: "O carregamento ainda não começou." },
      { status: 409 },
    );
  }

  const serviceUrl = process.env.OCPP_SERVICE_URL?.replace(/\/$/, "");
  const secret = process.env.OCPP_SERVICE_SECRET;
  if (!serviceUrl || !secret) {
    return NextResponse.json(
      { error: "Serviço do carregador não configurado." },
      { status: 503 },
    );
  }

  try {
    const response = await fetch(`${serviceUrl}/control/remote-stop`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": secret,
      },
      body: JSON.stringify({
        chargeBoxId: transaction.connector.chargePoint.chargeBoxId,
        transactionId: transaction.ocppTransactionId,
      }),
    });
    const result = (await response.json().catch(() => ({}))) as {
      status?: string;
      error?: string;
    };
    if (!response.ok || result.status !== "Accepted") {
      throw new Error(result.error || "Comando rejeitado pelo carregador.");
    }
    // Registra quando o pedido de parada foi aceito pelo carregador.
    // Falha aqui não pode virar erro: o carregador já aceitou o comando.
    await prisma.transaction
      .update({ where: { id }, data: { stopRequestedAt: new Date() } })
      .catch((error) => console.error("stopRequestedAt", error));
    return NextResponse.json({ status: "Accepted" });
  } catch (error) {
    console.error("POST /api/transactions/[id]/stop", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Não foi possível encerrar a recarga.",
      },
      { status: 503 },
    );
  }
}
