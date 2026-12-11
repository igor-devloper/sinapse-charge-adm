import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, loadChargePointFor, parseBody, requireAdminRequest } from "@/lib/api";
import { generatePairingToken, pairingUrl, provisionalChargeBoxId } from "@/lib/codes";
import { prisma } from "@/lib/db";
import { logAdminEvent } from "@/lib/events";
import { isOnline } from "@/lib/chargers";

type Context = { params: Promise<{ id: string }> };

// Consultada em intervalo pela tela de cadastro enquanto espera o carregador conectar.
export async function GET(request: Request, context: Context) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const loaded = await loadChargePointFor(auth.user, (await context.params).id);
  if ("response" in loaded) return loaded.response;
  const c = loaded.chargePoint;
  return NextResponse.json({
    paired: !!c.pairedAt,
    online: isOnline(c.lastHeartbeatAt),
    chargeBoxId: c.chargeBoxId,
    pairedAt: c.pairedAt,
    lastHeartbeatAt: c.lastHeartbeatAt,
    vendor: c.vendor,
    model: c.model,
    firmwareVersion: c.firmwareVersion,
    serialNumber: c.serialNumber,
  });
}

const actionSchema = z.object({ action: z.enum(["regenerate", "reset"]) });

/**
 * regenerate: gera outro link (use se o link vazou); o carregador precisa ser reconfigurado.
 * reset: volta ao estado "aguardando conexão" (troca de equipamento) e gera outro link.
 */
export async function POST(request: Request, context: Context) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const loaded = await loadChargePointFor(auth.user, (await context.params).id);
  if ("response" in loaded) return loaded.response;
  const body = await parseBody(request, actionSchema);
  if ("response" in body) return body.response;

  const current = loaded.chargePoint;
  const token = generatePairingToken();
  const reset = body.data.action === "reset";
  if (reset) {
    const active = await prisma.transaction.count({ where: { connector: { chargePointId: current.id }, paymentStatus: "PENDING" } });
    if (active > 0) return apiError("Há uma recarga em andamento. Aguarde finalizar antes de refazer o pareamento.", 409);
  }

  await prisma.chargePoint.update({
    where: { id: current.id },
    data: reset
      ? { pairingToken: token, pairedAt: null, chargeBoxId: provisionalChargeBoxId(token), lastHeartbeatAt: null, vendor: null, model: null, firmwareVersion: null, serialNumber: null }
      : { pairingToken: token },
  });
  await logAdminEvent(current.id, reset ? `Pareamento refeito por ${auth.user.name}` : `Link de pareamento renovado por ${auth.user.name}`, { by: auth.user.id }).catch(() => undefined);
  return NextResponse.json({ ocppUrl: pairingUrl(token) });
}
