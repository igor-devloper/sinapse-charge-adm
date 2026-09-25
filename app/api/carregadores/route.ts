import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";

function unauthorized() {
  return NextResponse.json(
    { error: "Sessão inválida ou expirada." },
    { status: 401 },
  );
}

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return unauthorized();
  const searchParams = new URL(request.url).searchParams;
  const companyId = searchParams.get("companyId");
  const publicScope = searchParams.get("scope") === "public";
  if (
    !publicScope &&
    user.role === "COMPANY_ADMIN" &&
    (!user.companyId || (companyId && companyId !== user.companyId))
  ) {
    return NextResponse.json(
      { error: "Você não pode acessar carregadores de outra empresa." },
      { status: 403 },
    );
  }

  const chargePoints = await prisma.chargePoint.findMany({
    where:
      publicScope || user.role === "DRIVER"
        ? { isRegistered: true }
        : {
            companyId:
              user.role === "COMPANY_ADMIN"
                ? user.companyId!
                : (companyId ?? undefined),
          },
    include: {
      connectors: true,
      company: { select: { id: true, name: true } },
      pricingProfile: {
        select: { pricePerKwhCents: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(chargePoints);
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return unauthorized();
  if (user.role === "DRIVER") {
    return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const requestedCompanyId =
    typeof body.companyId === "string" ? body.companyId : null;
  const companyId =
    user.role === "COMPANY_ADMIN" ? user.companyId : requestedCompanyId;

  if (!companyId) {
    return NextResponse.json(
      { error: "Informe a empresa do carregador." },
      { status: 400 },
    );
  }
  if (
    user.role === "COMPANY_ADMIN" &&
    requestedCompanyId &&
    requestedCompanyId !== user.companyId
  ) {
    return NextResponse.json(
      { error: "Você não pode criar carregadores para outra empresa." },
      { status: 403 },
    );
  }

  const chargeBoxId =
    typeof body.chargeBoxId === "string" ? body.chargeBoxId.trim() : "";
  if (!chargeBoxId) {
    return NextResponse.json(
      { error: "Informe o identificador do carregador." },
      { status: 400 },
    );
  }

  const connectorCount =
    typeof body.connectorCount === "number" &&
    Number.isInteger(body.connectorCount)
      ? Math.min(Math.max(body.connectorCount, 1), 20)
      : 1;

  const parseCoordinate = (value: unknown) => {
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim()) {
      return Number(value.replace(",", "."));
    }
    return null;
  };
  const latitude = parseCoordinate(body.latitude);
  const longitude = parseCoordinate(body.longitude);
  const parseMoneyToCents = (value: unknown) => {
    if (typeof value !== "string" && typeof value !== "number") return null;
    const number = Number(String(value).replace(",", "."));
    return Number.isFinite(number) ? Math.round(number * 100) : null;
  };
  const pricePerKwhCents = parseMoneyToCents(body.pricePerKwh);
  const costPerKwhCents = parseMoneyToCents(body.costPerKwh);

  if (
    (latitude !== null &&
      (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
    (longitude !== null &&
      (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))
  ) {
    return NextResponse.json(
      { error: "Informe coordenadas válidas." },
      { status: 400 },
    );
  }
  if (
    pricePerKwhCents === null ||
    pricePerKwhCents <= 0 ||
    costPerKwhCents === null ||
    costPerKwhCents < 0
  ) {
    return NextResponse.json(
      { error: "Informe o preço e o repasse por kWh." },
      { status: 400 },
    );
  }

  try {
    const chargePoint = await prisma.$transaction(async (tx) => {
      const pricingProfile = await tx.pricingProfile.create({
        data: {
          name: `Tarifa ${chargeBoxId}`,
          pricePerKwhCents,
          costPerKwhCents,
        },
      });
      return tx.chargePoint.create({
        data: {
          companyId,
          chargeBoxId,
          description:
            typeof body.description === "string"
              ? body.description.trim() || null
              : null,
          addressStreet:
            typeof body.addressStreet === "string"
              ? body.addressStreet.trim() || null
              : null,
          addressCity:
            typeof body.addressCity === "string"
              ? body.addressCity.trim() || null
              : null,
          addressState:
            typeof body.addressState === "string"
              ? body.addressState.trim() || null
              : null,
          latitude,
          longitude,
          pricingProfileId: pricingProfile.id,
          connectors: {
            create: Array.from({ length: connectorCount }, (_, index) => ({
              connectorId: index + 1,
            })),
          },
        },
        include: {
          connectors: true,
          company: { select: { id: true, name: true } },
          pricingProfile: true,
        },
      });
    });
    const baseUrl = (
      process.env.OCPP_PUBLIC_URL ||
      process.env.OCPP_SERVICE_URL ||
      "wss://ocpp.sinapsecharge.com"
    )
      .replace(/^http/, "ws")
      .replace(/\/$/, "");
    return NextResponse.json(
      {
        ...chargePoint,
        ocppUrl: `${baseUrl}/ocpp/${encodeURIComponent(chargeBoxId)}`,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/carregadores", error);
    return NextResponse.json(
      { error: "Não foi possível cadastrar o carregador." },
      { status: 400 },
    );
  }
}
