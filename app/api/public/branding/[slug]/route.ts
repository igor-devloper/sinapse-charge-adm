import { NextResponse } from "next/server";

import { apiError, clientIp } from "@/lib/api";
import { brandFromCompany } from "@/lib/branding";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

// O app (Flutter) de cada empresa busca aqui nome, logo e cor ao abrir. Sem sessão.
export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const limit = rateLimit(`public-brand:${clientIp(request)}`, 120, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ error: "Muitas consultas." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
  }
  const { slug } = await context.params;
  if (!/^[a-z0-9-]{3,48}$/.test(slug)) return apiError("Empresa não encontrada.", 404);

  const company = await prisma.company.findUnique({
    where: { slug },
    select: { name: true, slug: true, brandName: true, logoUrl: true, primaryColor: true, appUrl: true, isActive: true },
  });
  if (!company || !company.isActive) return apiError("Empresa não encontrada.", 404);
  return NextResponse.json(brandFromCompany(company), { headers: { "Cache-Control": "public, max-age=300" } });
}
