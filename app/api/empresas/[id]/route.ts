import { NextResponse } from "next/server";

import { Prisma } from "@/app/generated/prisma/client";
import { apiError, canAccessCompany, parseBody, requireAdminRequest } from "@/lib/api";
import { safeHttpUrl } from "@/lib/branding";
import { prisma } from "@/lib/db";
import { updateCompanyBrandingSchema } from "@/schemas/user.schema";

type Context = { params: Promise<{ id: string }> };

const select = { id: true, name: true, slug: true, brandName: true, logoUrl: true, primaryColor: true, appUrl: true, isActive: true } as const;

export async function GET(request: Request, context: Context) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const { id } = await context.params;
  if (!canAccessCompany(auth.user, id)) return apiError("Empresa não encontrada.", 404);
  const company = await prisma.company.findUnique({ where: { id }, select });
  return company ? NextResponse.json(company) : apiError("Empresa não encontrada.", 404);
}

// Identidade visual: o admin da empresa edita a própria; nome legal, slug e status são da Sinapse.
export async function PATCH(request: Request, context: Context) {
  const auth = await requireAdminRequest(request);
  if ("response" in auth) return auth.response;
  const { user } = auth;
  const { id } = await context.params;
  if (!canAccessCompany(user, id)) return apiError("Empresa não encontrada.", 404);

  const body = await parseBody(request, updateCompanyBrandingSchema);
  if ("response" in body) return body.response;
  const { name, slug, isActive, logoUrl, appUrl, ...brand } = body.data;
  if (user.role !== "PLATFORM_ADMIN" && (name !== undefined || slug !== undefined || isActive !== undefined)) {
    return apiError("Nome legal, identificador e status só podem ser alterados pela Sinapse.", 403);
  }
  // O schema só garante http(s) por regex; aqui o link é reparseado como URL de verdade.
  if ((logoUrl && !safeHttpUrl(logoUrl)) || (appUrl && !safeHttpUrl(appUrl))) return apiError("Link inválido.", 400);

  try {
    const company = await prisma.company.update({
      where: { id },
      data: { ...brand, ...(name !== undefined ? { name } : {}), ...(slug !== undefined ? { slug } : {}), ...(isActive !== undefined ? { isActive } : {}), ...(logoUrl !== undefined ? { logoUrl } : {}), ...(appUrl !== undefined ? { appUrl } : {}) },
      select,
    });
    return NextResponse.json(company);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return apiError("Esse identificador já está em uso por outra empresa.", 409);
      if (error.code === "P2025") return apiError("Empresa não encontrada.", 404);
    }
    console.error("PATCH /api/empresas/[id]", error);
    return apiError("Não foi possível salvar.", 500);
  }
}
