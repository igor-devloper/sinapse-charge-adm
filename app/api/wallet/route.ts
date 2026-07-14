import { NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const user = await getUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Sessão inválida ou expirada." }, { status: 401 });
  if (user.role !== "DRIVER") return NextResponse.json({ error: "Acesso restrito a motoristas." }, { status: 403 });
  const wallet = await prisma.wallet.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {}, select: { balanceCents: true, updatedAt: true } });
  return NextResponse.json(wallet);
}
