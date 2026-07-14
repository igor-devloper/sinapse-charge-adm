import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { error: "Sessão inválida ou expirada." },
      { status: 401 },
    );
  }

  const wallet = await prisma.wallet.upsert({
    where: { userId: user.id },
    create: { userId: user.id },
    update: {},
    include: {
      entries: {
        orderBy: { createdAt: "desc" },
        take: 100,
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
        },
      },
    },
  });

  return NextResponse.json({
    balanceCents: wallet.balanceCents,
    reservedBalanceCents: wallet.reservedBalanceCents,
    availableBalanceCents: wallet.balanceCents - wallet.reservedBalanceCents,
    updatedAt: wallet.updatedAt,
    entries: wallet.entries,
  });
}
