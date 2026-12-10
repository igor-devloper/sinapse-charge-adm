import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { walletStatementQuerySchema } from "@/schemas/wallet.schema";

// Extrato paginado por cursor: ?limit=1..100 (padrão 100) e ?cursor=<id da
// última movimentação recebida>. `nextCursor` vem nulo na última página.
export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { error: "Sessão inválida ou expirada." },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const query = walletStatementQuerySchema.safeParse({
    limit: searchParams.get("limit") ?? undefined,
    cursor: searchParams.get("cursor") ?? undefined,
  });
  if (!query.success) {
    return NextResponse.json(
      { error: query.error.issues[0]?.message },
      { status: 400 },
    );
  }
  const { limit, cursor } = query.data;

  const wallet = await prisma.wallet.upsert({
    where: { userId: user.id },
    create: { userId: user.id },
    update: {},
  });

  // Busca uma a mais para saber se existe próxima página.
  const rows = await prisma.walletEntry.findMany({
    where: { walletId: wallet.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: {
      id: true,
      type: true,
      amountCents: true,
      reservedDeltaCents: true,
      balanceAfterCents: true,
      reservedAfterCents: true,
      description: true,
      transactionId: true,
      createdAt: true,
      transaction: {
        select: {
          connector: {
            select: {
              chargePoint: { select: { description: true, chargeBoxId: true } },
            },
          },
        },
      },
    },
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;

  const entries = page.map(({ transaction, ...entry }) => {
    const chargePoint = transaction?.connector.chargePoint;
    return {
      ...entry,
      chargerName: chargePoint
        ? chargePoint.description || chargePoint.chargeBoxId
        : null,
    };
  });

  return NextResponse.json({
    balanceCents: wallet.balanceCents,
    reservedBalanceCents: wallet.reservedBalanceCents,
    availableBalanceCents: wallet.balanceCents - wallet.reservedBalanceCents,
    updatedAt: wallet.updatedAt,
    entries,
    nextCursor: hasMore ? page[page.length - 1].id : null,
  });
}
