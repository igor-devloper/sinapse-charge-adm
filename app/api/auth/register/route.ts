import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { createDriverSchema } from "@/schemas/user.schema";

export async function POST(request: Request) {
  const parsed = createDriverSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  let companyId: string | null = null;
  if (parsed.data.companySlug) {
    const company = await prisma.company.findUnique({ where: { slug: parsed.data.companySlug }, select: { id: true, isActive: true } });
    if (!company || !company.isActive) return NextResponse.json({ error: "Empresa não encontrada." }, { status: 404 });
    companyId = company.id;
  }
  try {
    const user = await prisma.user.create({
      data: { companyId, name: parsed.data.name, email: parsed.data.email, phone: parsed.data.phone, docNumber: parsed.data.docNumber, docType: "CPF", passwordHash: await hashPassword(parsed.data.password), role: "DRIVER", wallet: { create: {} } },
      select: { id: true, name: true, email: true, role: true },
    });
    const session = await createSession(user.id, true);
    return NextResponse.json({ user, token: session.token, expiresAt: session.expiresAt.toISOString() }, { status: 201 });
  } catch (error) {
    console.error("POST /api/auth/register", error);
    return NextResponse.json({ error: "E-mail ou CPF já cadastrado." }, { status: 409 });
  }
}
