import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "../ui/app-shell";
import { CompanyRegistration } from "./company-registration";

export default async function CompaniesPage() {
  const user = await requireUser();
  if (user.role !== "PLATFORM_ADMIN") redirect("/");
  const companies = await prisma.company.findMany({ include: { _count: { select: { chargePoints: true, users: true } } }, orderBy: { createdAt: "desc" } });
  return <AppShell active="Empresas" user={user}><main className="mx-auto max-w-[1480px] p-5 sm:p-8"><header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-bold text-cyan-700">Clientes</p><h1 className="mt-2 font-display text-3xl font-bold tracking-[-.04em] text-slate-950">Empresas</h1><p className="mt-2 text-sm text-slate-500">Gerencie as operações que usam a plataforma.</p></div><CompanyRegistration /></header><section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,.04)]"><div className="grid grid-cols-[1.5fr_1fr_.5fr_.5fr] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400"><span>Empresa</span><span>CNPJ</span><span>Carregadores</span><span>Usuários</span></div>{companies.length === 0 ? <p className="p-12 text-center text-sm text-slate-500">Nenhuma empresa cadastrada.</p> : companies.map(company => <div key={company.id} className="grid grid-cols-[1.5fr_1fr_.5fr_.5fr] gap-4 border-b border-slate-100 px-5 py-5 text-sm last:border-0"><strong>{company.name}</strong><span className="text-slate-500">{company.cnpj}</span><span>{company._count.chargePoints}</span><span>{company._count.users}</span></div>)}</section></main></AppShell>;
}
