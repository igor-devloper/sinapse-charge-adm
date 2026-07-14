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

  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id },
    include: {
      connector: {
        select: {
          connectorId: true,
          chargePoint: {
            select: {
              chargeBoxId: true,
              description: true,
              addressStreet: true,
              addressCity: true,
              addressState: true,
              company: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
    orderBy: { startTimestamp: "desc" },
  });

  return NextResponse.json(transactions);
}
