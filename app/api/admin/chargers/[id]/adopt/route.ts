import { NextResponse } from "next/server";

import { apiError, loadChargePointFor, parseBody, requireAdminRequest } from "@/lib/api";
import { prisma } from "@/lib/db";
import { logAdminEvent } from "@/lib/events";
import { adoptDiscoveredSchema } from "@/schemas/charger.schema";

type Context = { params: Promise<{ id: string }> };

// Vincula um equipamento "detectado" (conectou com ID desconhecido) a este cadastro.
// Restrito à Sinapse: um equipamento sem dono pode pertencer a qualquer cliente.
export async function POST(request: Request, context: Context) {
  const auth = await requireAdminRequest(request, { platformOnly: true });
  if ("response" in auth) return auth.response;
  const loaded = await loadChargePointFor(auth.user, (await context.params).id);
  if ("response" in loaded) return loaded.response;
  const body = await parseBody(request, adoptDiscoveredSchema);
  if ("response" in body) return body.response;

  const current = loaded.chargePoint;
  if (current.pairedAt) return apiError("Este carregador já está pareado. Refaça o pareamento antes de vincular outro equipamento.", 409);

  const discovered = await prisma.discoveredChargePoint.findUnique({ where: { id: body.data.discoveredId } });
  if (!discovered) return apiError("Equipamento detectado não encontrado (pode ter sido vinculado).", 404);
  if (await prisma.chargePoint.findUnique({ where: { chargeBoxId: discovered.chargeBoxId }, select: { id: true } })) {
    return apiError("Já existe um carregador cadastrado com esse ID.", 409);
  }

  await prisma.$transaction([
    prisma.chargePoint.update({
      where: { id: current.id },
      data: {
        chargeBoxId: discovered.chargeBoxId,
        pairedAt: new Date(),
        vendor: discovered.vendor,
        model: discovered.model,
        firmwareVersion: discovered.firmwareVersion,
        serialNumber: discovered.serialNumber,
      },
    }),
    prisma.discoveredChargePoint.delete({ where: { id: discovered.id } }),
  ]);
  await logAdminEvent(current.id, `Equipamento ${discovered.chargeBoxId} vinculado por ${auth.user.name}`, { by: auth.user.id }).catch(() => undefined);
  return NextResponse.json({ chargeBoxId: discovered.chargeBoxId });
}
