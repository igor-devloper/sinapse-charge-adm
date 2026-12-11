import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { brandFromCompany, PLATFORM_BRAND, type Brand } from "@/lib/branding";
import { prisma } from "@/lib/db";

/** Cookie com a empresa que o PLATFORM_ADMIN está "visitando". Sempre revalidado no banco. */
export const SCOPE_COOKIE = "sc_scope";

export type ScopedCompany = {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  logoUrl: string | null;
  primaryColor: string;
  appUrl: string | null;
  isActive: boolean;
};

export type AdminContext = {
  user: { id: string; name: string; email: string; role: "PLATFORM_ADMIN" | "COMPANY_ADMIN"; companyId: string | null };
  isPlatform: boolean;
  /** Empresa efetiva: a do COMPANY_ADMIN, ou a escolhida pelo PLATFORM_ADMIN (null = todas). */
  companyId: string | null;
  company: ScopedCompany | null;
  brand: Brand;
  /** Só preenchido para PLATFORM_ADMIN (alimenta o seletor de empresa). */
  companies: ScopedCompany[];
};

const companySelect = {
  id: true,
  name: true,
  slug: true,
  brandName: true,
  logoUrl: true,
  primaryColor: true,
  appUrl: true,
  isActive: true,
} as const;

/**
 * Contexto de qualquer tela do painel. Motoristas não entram aqui: o painel é
 * de operação, e deixá-los passar exporia métricas de toda a rede.
 */
export const getAdminContext = cache(async (): Promise<AdminContext> => {
  const user = await requireUser();
  if (user.role === "DRIVER") redirect("/acesso-restrito");
  const role = user.role;

  if (role === "COMPANY_ADMIN") {
    const company = user.companyId
      ? await prisma.company.findUnique({ where: { id: user.companyId }, select: companySelect })
      : null;
    if (!company) redirect("/acesso-restrito");
    return {
      user: { ...user, role },
      isPlatform: false,
      companyId: company.id,
      company,
      brand: brandFromCompany(company),
      companies: [],
    };
  }

  const companies = await prisma.company.findMany({ select: companySelect, orderBy: { name: "asc" } });
  const selected = (await cookies()).get(SCOPE_COOKIE)?.value;
  const company = companies.find((item) => item.id === selected) ?? null;
  return {
    user: { ...user, role },
    isPlatform: true,
    companyId: company?.id ?? null,
    company,
    brand: company ? brandFromCompany(company) : PLATFORM_BRAND,
    companies,
  };
});

/** Exige PLATFORM_ADMIN (ex.: tela de empresas). */
export async function requirePlatformContext() {
  const context = await getAdminContext();
  if (!context.isPlatform) redirect("/");
  return context;
}

export function chargePointScope(context: Pick<AdminContext, "companyId">) {
  return context.companyId ? { companyId: context.companyId } : {};
}

export function transactionScope(context: Pick<AdminContext, "companyId">) {
  return context.companyId ? { connector: { chargePoint: { companyId: context.companyId } } } : {};
}
