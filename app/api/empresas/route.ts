import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { slugify } from "@/lib/codes";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { createCompanySchema } from "@/schemas/user.schema";

async function requirePlatformAdmin(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return { response: NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 }) };
  if (user.role !== "PLATFORM_ADMIN") return { response: NextResponse.json({ error: "Acesso restrito à administração da plataforma." }, { status: 403 }) };
  return { user };
}

export async function GET(request: Request) {
  const auth = await requirePlatformAdmin(request);
  if ("response" in auth) return auth.response;

  return NextResponse.json(await prisma.company.findMany({
    include: { _count: { select: { chargePoints: true, users: true } } },
    orderBy: { createdAt: "desc" },
  }));
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin(request);
  if ("response" in auth) return auth.response;

  const parsed = createCompanySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const { name, cnpj, adminName, adminEmail, adminPhone, adminPassword } = parsed.data;

  try {
    const base = slugify(name) || "empresa";
    let slug = base;
    for (let n = 2; await prisma.company.findUnique({ where: { slug }, select: { id: true } }); n += 1) slug = `${base}-${n}`;
    const company = await prisma.company.create({
      data: {
        name,
        cnpj,
        slug,
        users: { create: { name: adminName, email: adminEmail, phone: adminPhone || null, passwordHash: await hashPassword(adminPassword), role: "COMPANY_ADMIN" } },
      },
      include: { _count: { select: { chargePoints: true, users: true } } },
    });
    return NextResponse.json(company, { status: 201 });
  } catch (error) {
    console.error("POST /api/empresas", error);
    return NextResponse.json({ error: "Não foi possível cadastrar a empresa." }, { status: 400 });
  }
}
