import { NextResponse } from "next/server";

import { Prisma } from "@/app/generated/prisma/client";
import { apiError, loadChargePointFor, parseBody, requireAdminRequest } from "@/lib/api";
import { prisma } from "@/lib/db";
import { logAdminEvent } from "@/lib/events";
import { updateChargerSchema } from "@/schemas/charger.schema";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const loaded = await loadChargePointFor(auth.user, (await context.params).id);
  if ("response" in loaded) return loaded.response;
  return NextResponse.json(loaded.chargePoint);
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const { user } = auth;
  const loaded = await loadChargePointFor(user, (await context.params).id);
  if ("response" in loaded) return loaded.response;
  const current = loaded.chargePoint;

  const body = await parseBody(request, updateChargerSchema);
  if ("response" in body) return body.response;
  const { pricePerKwhCents, costPerKwhCents, ...fields } = body.data;

  // Cada campo só vai para o banco se foi enviado (undefined = não mexe).
  const data: Prisma.ChargePointUpdateInput = {};
  const changes: string[] = [];
  const assign = <K extends keyof typeof fields>(key: K, label: string) => {
    const value = fields[key];
    if (value === undefined) return;
    (data as Record<string, unknown>)[key] = value;
    if (value !== (current as Record<string, unknown>)[key]) changes.push(label);
  };
  assign("description", "nome");
  assign("addressStreet", "endereço");
  assign("addressCity", "cidade");
  assign("addressState", "UF");
  assign("latitude", "latitude");
  assign("longitude", "longitude");
  assign("isPublic", fields.isPublic ? "visível no app" : "oculto no app");
  assign("isActive", fields.isActive ? "habilitado" : "desabilitado");
  assign("chargeBoxId", "ID OCPP");

  const newPrice = pricePerKwhCents ?? current.pricingProfile?.pricePerKwhCents;
  const newCost = costPerKwhCents ?? current.pricingProfile?.costPerKwhCents;
  const pricingChanged = pricePerKwhCents !== undefined || costPerKwhCents !== undefined;
  if (pricingChanged) {
    if (newPrice === undefined || newCost === undefined) return apiError("Informe preço e repasse juntos para criar a tarifa.", 400);
    if (newCost > newPrice) return apiError("O repasse à empresa não pode ser maior que o preço cobrado do motorista.", 400);
    data.pricingProfile = current.pricingProfileId
      ? { update: { pricePerKwhCents: newPrice, costPerKwhCents: newCost } }
      : { create: { name: `Tarifa ${current.description ?? current.chargeBoxId}`, pricePerKwhCents: newPrice, costPerKwhCents: newCost } };
    changes.push(`tarifa ${current.pricingProfile?.pricePerKwhCents ?? "—"}→${newPrice} ¢/kWh`);
  }

  try {
    const updated = await prisma.chargePoint.update({
      where: { id: current.id },
      data,
      omit: { pairingToken: true },
      include: { connectors: true, pricingProfile: true },
    });
    if (changes.length) await logAdminEvent(current.id, `Editado por ${user.name}: ${changes.join(", ")}`, { by: user.id }).catch(() => undefined);
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return apiError("Já existe um carregador com esse ID OCPP.", 409);
    }
    console.error("PATCH /api/admin/chargers/[id]", error);
    return apiError("Não foi possível salvar as alterações.", 500);
  }
}

export async function DELETE(request: Request, context: Context) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const { user } = auth;
  const loaded = await loadChargePointFor(user, (await context.params).id);
  if ("response" in loaded) return loaded.response;
  const current = loaded.chargePoint;

  // Recargas e financeiro referenciam o conector: com histórico, só dá para desabilitar.
  const history = await prisma.transaction.count({ where: { connector: { chargePointId: current.id } } });
  if (history > 0) {
    await prisma.chargePoint.update({ where: { id: current.id }, data: { isActive: false } });
    await logAdminEvent(current.id, `Arquivado por ${user.name} (possui ${history} recargas no histórico)`, { by: user.id }).catch(() => undefined);
    return NextResponse.json({ archived: true, message: "O carregador tem histórico de recargas e foi desabilitado em vez de excluído." });
  }

  await prisma.$transaction([
    prisma.connector.deleteMany({ where: { chargePointId: current.id } }),
    prisma.chargePoint.delete({ where: { id: current.id } }),
    ...(current.pricingProfileId
      ? [prisma.pricingProfile.deleteMany({ where: { id: current.pricingProfileId, chargePoints: { none: { id: { not: current.id } } } } })]
      : []),
  ]);
  return NextResponse.json({ deleted: true });
}
