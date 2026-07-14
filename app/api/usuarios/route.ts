import { NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { createManagedUserSchema } from "@/schemas/user.schema";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
  if (user.role === "DRIVER") return NextResponse.json({ error: "Acesso negado." }, { status: 403 });
  return NextResponse.json(await prisma.user.findMany({
    where: user.role === "COMPANY_ADMIN" ? { companyId: user.companyId!, role: "DRIVER" } : { role: "COMPANY_ADMIN" },
    select: { id: true, name: true, email: true, phone: true, role: true, company: { select: { id: true, name: true } }, createdAt: true },
    orderBy: { createdAt: "desc" },
  }));
}

export async function POST(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
  if (user.role !== "PLATFORM_ADMIN") return NextResponse.json({ error: "Cadastro restrito ao administrador Sinapse." }, { status: 403 });
  const parsed = createManagedUserSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const companyId = parsed.data.companyId;
  if (!companyId) return NextResponse.json({ error: "Informe a empresa." }, { status: 400 });
  try {
    const created = await prisma.user.create({ data: { name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone || null, passwordHash: await hashPassword(parsed.data.password), companyId, role: "COMPANY_ADMIN" }, select: { id: true, name: true, email: true, role: true, company: { select: { id: true, name: true } } } });
    return NextResponse.json(created, { status: 201 });
  } catch (error) { console.error("POST /api/usuarios", error); return NextResponse.json({ error: "Não foi possível cadastrar o usuário." }, { status: 400 }); }
}
