"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SCOPE_COOKIE } from "@/lib/scope";

/**
 * PLATFORM_ADMIN escolhe qual empresa está visualizando ("" = todas).
 * É só preferência de visualização: toda consulta continua revalidando o papel do usuário.
 */
export async function setCompanyScope(companyId: string) {
  const user = await requireUser();
  if (user.role !== "PLATFORM_ADMIN") return { ok: false as const, error: "Acesso negado." };

  const cookieStore = await cookies();
  if (!companyId) {
    cookieStore.delete(SCOPE_COOKIE);
  } else {
    const exists = await prisma.company.findUnique({ where: { id: companyId }, select: { id: true } });
    if (!exists) return { ok: false as const, error: "Empresa não encontrada." };
    cookieStore.set(SCOPE_COOKIE, companyId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  revalidatePath("/", "layout");
  return { ok: true as const };
}
