import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updatePricingSchema } from "@/schemas/charger.schema";

export async function GET(
  request: Request,
  context: { params: Promise<{ chargeBoxId: string }> },
) {
  const user = await getUserFromRequest(request);
  if (!user)
    return NextResponse.json(
      { error: "Sessão inválida ou expirada." },
      { status: 401 },
    );
  if (user.role === "DRIVER")
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const { chargeBoxId } = await context.params;
  const chargePoint = await prisma.chargePoint.findUnique({
    where: { chargeBoxId },
    omit: { pairingToken: true },
    include: {
      connectors: true,
      company: { select: { id: true, name: true } },
    },
  });

  if (!chargePoint)
    return NextResponse.json(
      { error: "Carregador não encontrado." },
      { status: 404 },
    );
  if (
    user.role === "COMPANY_ADMIN" &&
    chargePoint.companyId !== user.companyId
  ) {
    return NextResponse.json(
      { error: "Você não pode acessar carregadores de outra empresa." },
      { status: 403 },
    );
  }

  return NextResponse.json(chargePoint);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ chargeBoxId: string }> },
) {
  const user = await getUserFromRequest(request);
  if (!user)
    return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
  if (user.role === "DRIVER")
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const parsed = updatePricingSchema.safeParse(await request.json());
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message },
      { status: 400 },
    );
  const { chargeBoxId } = await context.params;
  const current = await prisma.chargePoint.findUnique({
    where: { chargeBoxId },
    select: { companyId: true, pricingProfileId: true },
  });
  if (!current)
    return NextResponse.json(
      { error: "Carregador não encontrado." },
      { status: 404 },
    );
  if (user.role === "COMPANY_ADMIN" && current.companyId !== user.companyId)
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });

  const chargePoint = await prisma.chargePoint.update({
    where: { chargeBoxId },
    data: {
      pricingProfile: current.pricingProfileId
        ? { update: parsed.data }
        : {
            create: {
              name: `Tarifa ${chargeBoxId}`,
              ...parsed.data,
            },
          },
    },
    omit: { pairingToken: true },
    include: { pricingProfile: true },
  });
  return NextResponse.json(chargePoint);
}
