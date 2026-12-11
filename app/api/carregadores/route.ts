import { NextResponse } from "next/server";

import { Prisma } from "@/app/generated/prisma/client";
import { apiError, canAccessCompany, parseBody, requireAdminRequest } from "@/lib/api";
import { getUserFromRequest } from "@/lib/auth";
import { generatePairingToken, generatePublicCode, pairingUrl, provisionalChargeBoxId } from "@/lib/codes";
import { prisma } from "@/lib/db";
import { logAdminEvent } from "@/lib/events";
import { createChargerSchema } from "@/schemas/charger.schema";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return apiError("Sessão inválida ou expirada.", 401);

  const searchParams = new URL(request.url).searchParams;
  const companyId = searchParams.get("companyId");
  const publicScope = searchParams.get("scope") === "public";
  if (
    !publicScope &&
    user.role === "COMPANY_ADMIN" &&
    (!user.companyId || (companyId && companyId !== user.companyId))
  ) {
    return apiError("Você não pode acessar carregadores de outra empresa.", 403);
  }

  // App do motorista: só estações ativas e públicas; se o motorista pertence a uma
  // empresa (app white-label), só as dela.
  const driverView = publicScope || user.role === "DRIVER";
  const chargePoints = await prisma.chargePoint.findMany({
    where: driverView
      ? { isRegistered: true, isActive: true, isPublic: true, ...(user.role === "DRIVER" && user.companyId ? { companyId: user.companyId } : {}) }
      : { companyId: user.role === "COMPANY_ADMIN" ? user.companyId! : (companyId ?? undefined) },
    // pairingToken é credencial de conexão do carregador: nunca sai numa listagem.
    omit: { pairingToken: true },
    include: {
      connectors: true,
      company: { select: { id: true, name: true, slug: true, brandName: true, logoUrl: true, primaryColor: true } },
      pricingProfile: { select: { pricePerKwhCents: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(chargePoints);
}

export async function POST(request: Request) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const { user } = auth;

  const body = await parseBody(request, createChargerSchema);
  if ("response" in body) return body.response;
  const data = body.data;

  const companyId = user.role === "COMPANY_ADMIN" ? user.companyId : (data.companyId ?? null);
  if (!companyId) return apiError("Informe a empresa do carregador.", 400);
  if (!canAccessCompany(user, companyId) || (data.companyId && data.companyId !== companyId && user.role === "COMPANY_ADMIN")) {
    return apiError("Você não pode criar carregadores para outra empresa.", 403);
  }
  const company = await prisma.company.findUnique({ where: { id: companyId }, select: { id: true } });
  if (!company) return apiError("Empresa não encontrada.", 404);

  const pairingToken = generatePairingToken();
  const chargeBoxId = data.chargeBoxId ?? provisionalChargeBoxId(pairingToken);

  // O código do QR é aleatório de 6 dígitos: em colisão, sorteia outro.
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const chargePoint = await prisma.$transaction(async (tx) => {
        const pricingProfile = await tx.pricingProfile.create({
          data: { name: `Tarifa ${data.description}`, pricePerKwhCents: data.pricePerKwhCents, costPerKwhCents: data.costPerKwhCents },
        });
        return tx.chargePoint.create({
          data: {
            companyId,
            chargeBoxId,
            publicCode: generatePublicCode(),
            pairingToken,
            description: data.description,
            addressStreet: data.addressStreet ?? null,
            addressCity: data.addressCity ?? null,
            addressState: data.addressState ?? null,
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
            isPublic: data.isPublic ?? true,
            pricingProfileId: pricingProfile.id,
            connectors: { create: Array.from({ length: data.connectorCount }, (_, index) => ({ connectorId: index + 1 })) },
          },
          select: { id: true, publicCode: true, chargeBoxId: true, description: true },
        });
      });
      await logAdminEvent(chargePoint.id, `Carregador cadastrado por ${user.name}`, { by: user.id }).catch(() => undefined);
      return NextResponse.json({ ...chargePoint, ocppUrl: pairingUrl(pairingToken) }, { status: 201 });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const target = String((error.meta as { target?: unknown })?.target ?? "");
        if (target.includes("chargeBoxId")) return apiError("Já existe um carregador com esse ID OCPP.", 409);
        continue; // colisão de publicCode: tenta de novo
      }
      console.error("POST /api/carregadores", error);
      return apiError("Não foi possível cadastrar o carregador.", 500);
    }
  }
  return apiError("Não foi possível gerar o código do QR. Tente novamente.", 503);
}
