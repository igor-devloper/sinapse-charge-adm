import { NextResponse } from "next/server";

import { getUserFromRequest, revokeOtherSessions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { changePasswordSchema } from "@/schemas/user.schema";

export async function POST(request: Request) {
  const sessionUser = await getUserFromRequest(request);
  if (!sessionUser) {
    return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
  }

  const parsed = changePasswordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, passwordHash: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
    }

    if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      // 403 e não 401: o app trata 401 como sessão expirada.
      return NextResponse.json({ error: "Senha atual incorreta." }, { status: 403 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(parsed.data.newPassword) },
    });
    // Quem tinha a senha antiga em outro aparelho precisa entrar de novo.
    await revokeOtherSessions(request, user.id);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/auth/change-password", error);
    return NextResponse.json(
      { error: "Não foi possível alterar a senha agora. Tente novamente." },
      { status: 500 },
    );
  }
}
