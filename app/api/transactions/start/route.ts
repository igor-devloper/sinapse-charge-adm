import { NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startTransactionSchema } from "@/schemas/wallet.schema";

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
  if (user.role !== "DRIVER") return NextResponse.json({ error: "Acesso restrito a motoristas." }, { status: 403 });
  const parsed = startTransactionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });

  const connector = await prisma.connector.findUnique({
    where: { chargePointId_connectorId: { chargePointId: (await prisma.chargePoint.findUnique({ where: { chargeBoxId: parsed.data.chargeBoxId }, select: { id: true } }))?.id || "", connectorId: parsed.data.connectorId } },
    include: { chargePoint: { select: { chargeBoxId: true, isRegistered: true } } },
  });
  if (!connector?.chargePoint.isRegistered) return NextResponse.json({ error: "Carregador ou conector não encontrado." }, { status: 404 });
  if (connector.status !== "AVAILABLE") return NextResponse.json({ error: "Este conector não está disponível." }, { status: 409 });

  if (parsed.data.paymentType === "WALLET") {
    const wallet = await prisma.wallet.findUnique({ where: { userId: user.id }, select: { balanceCents: true } });
    if (!wallet || wallet.balanceCents <= 0) return NextResponse.json({ error: "Adicione saldo à carteira antes de iniciar." }, { status: 402 });
  } else if ((await prisma.card.count({ where: { userId: user.id } })) === 0) {
    return NextResponse.json({ error: "Cadastre um cartão antes de iniciar." }, { status: 402 });
  }

  const transaction = await prisma.transaction.create({ data: { connectorId: connector.id, userId: user.id, paymentType: parsed.data.paymentType, startTimestamp: new Date() } });
  const serviceUrl = process.env.OCPP_SERVICE_URL?.replace(/\/$/, "");
  const secret = process.env.OCPP_SERVICE_SECRET;
  if (!serviceUrl || !secret) {
    await prisma.transaction.update({ where: { id: transaction.id }, data: { paymentStatus: "CANCELLED" } });
    return NextResponse.json({ error: "Serviço OCPP não configurado." }, { status: 503 });
  }
  try {
    const response = await fetch(`${serviceUrl}/control/remote-start`, { method: "POST", headers: { "Content-Type": "application/json", "x-internal-secret": secret }, body: JSON.stringify({ chargeBoxId: connector.chargePoint.chargeBoxId, connectorId: parsed.data.connectorId, idTag: user.id }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.status === "Rejected") throw new Error(typeof result.error === "string" ? result.error : "Comando rejeitado.");
    return NextResponse.json(transaction, { status: 201 });
  } catch (error) {
    await prisma.transaction.update({ where: { id: transaction.id }, data: { paymentStatus: "CANCELLED" } });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível iniciar a recarga." }, { status: 503 });
  }
}
