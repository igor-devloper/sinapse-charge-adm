import "server-only";

import { NextResponse } from "next/server";
import type { ZodType } from "zod";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";

export function apiError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

type SessionUser = NonNullable<Awaited<ReturnType<typeof getUserFromRequest>>>;
export type AdminUser = SessionUser & { role: "PLATFORM_ADMIN" | "COMPANY_ADMIN" };

/**
 * Mutação autenticada por cookie só vale se vier do próprio painel. O SameSite=Lax do
 * cookie já barra POST cross-site; isto é a segunda camada. Chamadas com Bearer (app)
 * não dependem de cookie e não passam por aqui.
 */
function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // navegação/ferramenta sem Origin: o cookie Lax cobre
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function requireAdminRequest(
  request: Request,
  options: { platformOnly?: boolean } = {},
): Promise<{ user: AdminUser } | { response: NextResponse }> {
  const user = await getUserFromRequest(request);
  if (!user) return { response: apiError("Sessão inválida ou expirada.", 401) };
  if (user.role === "DRIVER") return { response: apiError("Acesso negado.", 403) };
  if (options.platformOnly && user.role !== "PLATFORM_ADMIN") {
    return { response: apiError("Acesso restrito à administração da plataforma.", 403) };
  }
  const usesBearer = request.headers.get("authorization")?.startsWith("Bearer ");
  if (request.method !== "GET" && request.method !== "HEAD" && !usesBearer && !isSameOrigin(request)) {
    return { response: apiError("Origem não permitida.", 403) };
  }
  return { user: user as AdminUser };
}

export function canAccessCompany(user: AdminUser, companyId: string) {
  return user.role === "PLATFORM_ADMIN" || user.companyId === companyId;
}

/** Lê e valida o corpo JSON; devolve a primeira mensagem de erro do Zod em português. */
export async function parseBody<T>(request: Request, schema: ZodType<T>) {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { response: apiError("Corpo da requisição inválido.", 400) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { response: apiError(parsed.error.issues[0]?.message ?? "Revise os dados.", 400) };
  }
  return { data: parsed.data };
}

/**
 * Carrega o carregador pelo id interno já checando a empresa. Responde 404 (e não 403)
 * para recurso de outra empresa, para não revelar que ele existe.
 */
export async function loadChargePointFor(user: AdminUser, id: string) {
  const chargePoint = await prisma.chargePoint.findUnique({
    where: { id },
    omit: { pairingToken: true }, // credencial do carregador: só a tela de Conexão a lê, direto do banco
    include: { connectors: { orderBy: { connectorId: "asc" } }, pricingProfile: true, company: { select: { id: true, name: true, slug: true } } },
  });
  if (!chargePoint || !canAccessCompany(user, chargePoint.companyId)) {
    return { response: apiError("Carregador não encontrado.", 404) };
  }
  return { chargePoint };
}

export function clientIp(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}
