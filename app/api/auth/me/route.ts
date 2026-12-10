import { NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updateProfileSchema } from "@/schemas/user.schema";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
  return NextResponse.json({ user });
}

// Altera nome e/ou telefone. E-mail e CPF não mudam por aqui.
export async function PATCH(request: Request) {
  const sessionUser = await getUserFromRequest(request);
  if (!sessionUser) {
    return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
  }

  const parsed = updateProfileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  try {
    const user = await prisma.user.update({
      where: { id: sessionUser.id },
      data: parsed.data,
      select: { id: true, name: true, email: true, role: true, companyId: true },
    });
    return NextResponse.json({ user });
  } catch (error) {
    console.error("PATCH /api/auth/me", error);
    return NextResponse.json(
      { error: "Não foi possível salvar agora. Tente novamente." },
      { status: 500 },
    );
  }
}
