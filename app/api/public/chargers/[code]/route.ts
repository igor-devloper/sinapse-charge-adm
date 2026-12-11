import { NextResponse } from "next/server";

import { apiError, clientIp } from "@/lib/api";
import { isOnline } from "@/lib/chargers";
import { brandFromCompany } from "@/lib/branding";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

// Resolve o código do QR (6 dígitos) em dados públicos da estação. Sem sessão.
// Nunca devolve chargeBoxId nem pairingToken: o código basta para iniciar a recarga.
export async function GET(request: Request, context: { params: Promise<{ code: string }> }) {
  const limit = rateLimit(`public-code:${clientIp(request)}`, 60, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Muitas consultas. Tente novamente em instantes." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }

  const { code } = await context.params;
  if (!/^\d{6}$/.test(code)) return apiError("Código inválido.", 400);

  const chargePoint = await prisma.chargePoint.findUnique({
    where: { publicCode: code },
    select: {
      publicCode: true,
      description: true,
      addressStreet: true,
      addressCity: true,
      addressState: true,
      latitude: true,
      longitude: true,
      isActive: true,
      isPublic: true,
      isRegistered: true,
      lastHeartbeatAt: true,
      connectors: { select: { connectorId: true, type: true, status: true }, orderBy: { connectorId: "asc" } },
      pricingProfile: { select: { pricePerKwhCents: true } },
      company: { select: { name: true, slug: true, brandName: true, logoUrl: true, primaryColor: true, appUrl: true, isActive: true } },
    },
  });
  if (!chargePoint || !chargePoint.isActive || !chargePoint.isRegistered || !chargePoint.company.isActive) {
    return apiError("Carregador não encontrado.", 404);
  }

  return NextResponse.json(
    {
      publicCode: chargePoint.publicCode,
      description: chargePoint.description,
      addressStreet: chargePoint.addressStreet,
      addressCity: chargePoint.addressCity,
      addressState: chargePoint.addressState,
      latitude: chargePoint.latitude,
      longitude: chargePoint.longitude,
      isPublic: chargePoint.isPublic,
      connectors: chargePoint.connectors,
      pricingProfile: chargePoint.pricingProfile,
      online: isOnline(chargePoint.lastHeartbeatAt),
      brand: brandFromCompany(chargePoint.company),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
