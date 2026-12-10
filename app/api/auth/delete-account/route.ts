import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";

import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { deleteAccountSchema } from "@/schemas/user.schema";

// Exclusão de conta pedida pelo próprio motorista (exigência da App Store).
// Anonimiza os dados pessoais e mantém carteira, movimentações e carregamentos,
// que são registro financeiro. A conta deixa de poder entrar.
export async function POST(request: Request) {
  const sessionUser = await getUserFromRequest(request);
  if (!sessionUser) {
    return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
  }
  if (sessionUser.role !== "DRIVER") {
    return NextResponse.json(
      { error: "Contas de administração são excluídas pela equipe Sinapse." },
      { status: 403 },
    );
  }

  const parsed = deleteAccountSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      include: { wallet: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
    }

    if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
      // 403 e não 401: o app trata 401 como sessão expirada.
      return NextResponse.json({ error: "Senha incorreta." }, { status: 403 });
    }

    const activeCharge = await prisma.transaction.findFirst({
      where: { userId: user.id, paymentStatus: "PENDING" },
      select: { id: true },
    });
    if (activeCharge || (user.wallet?.reservedBalanceCents ?? 0) > 0) {
      return NextResponse.json(
        {
          code: "CHARGE_IN_PROGRESS",
          error: "Há uma recarga em andamento. Encerre-a antes de excluir a conta.",
        },
        { status: 409 },
      );
    }

    const balanceCents = user.wallet?.balanceCents ?? 0;
    if (balanceCents > 0 && !parsed.data.acceptBalanceLoss) {
      return NextResponse.json(
        {
          code: "BALANCE_REMAINING",
          balanceCents,
          error: "Você ainda tem saldo na carteira. Ele será perdido ao excluir a conta.",
        },
        { status: 409 },
      );
    }

    await prisma.$transaction([
      prisma.authSession.deleteMany({ where: { userId: user.id } }),
      prisma.card.deleteMany({ where: { userId: user.id } }),
      prisma.rfidTag.updateMany({
        where: { userId: user.id },
        data: { userId: null, active: false },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          name: "Conta excluída",
          // .invalid nunca resolve e não colide com e-mail real; libera o
          // e-mail e o CPF originais para um novo cadastro.
          email: `excluido-${user.id}@anonimo.invalid`,
          phone: null,
          docNumber: null,
          // Não está no formato "scrypt$..." e por isso nunca valida.
          passwordHash: `excluida$${randomBytes(16).toString("hex")}`,
        },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/auth/delete-account", error);
    return NextResponse.json(
      { error: "Não foi possível excluir a conta agora. Tente novamente." },
      { status: 500 },
    );
  }
}
