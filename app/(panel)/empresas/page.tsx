import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { prisma } from "@/lib/db";
import { requirePlatformContext } from "@/lib/scope";
import { EmptyState } from "../../ui/empty-state";
import { PageHeader } from "../../ui/page-header";
import { CompanyRegistration } from "./company-registration";

export const metadata = { title: "Empresas" };

export default async function CompaniesPage() {
  const context = await requirePlatformContext();
  // Dentro de uma empresa não se cadastra outra: a lista de empresas é da visão "Todas as empresas".
  if (context.company) redirect(`/empresas/${context.company.id}`);
  const companies = await prisma.company.findMany({
    include: { _count: { select: { chargePoints: true, users: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <PageHeader title="Empresas" description="Cada empresa tem o próprio painel, app e QR codes com a identidade dela." actions={<CompanyRegistration />} />
      <div className="overflow-hidden rounded-xl border bg-card">
        {companies.length === 0 ? (
          <EmptyState icon={Building2} title="Nenhuma empresa cadastrada">Cadastre a primeira empresa cliente para criar o painel e o app dela.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="pl-5">Empresa</TableHead>
                <TableHead>Identificador</TableHead>
                <TableHead>CNPJ</TableHead>
                <TableHead className="text-right">Carregadores</TableHead>
                <TableHead className="text-right">Usuários</TableHead>
                <TableHead className="pr-5">Situação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {companies.map((company) => (
                <TableRow key={company.id} className="relative">
                  <TableCell className="pl-5">
                    <span className="flex items-center gap-3">
                      <span className="size-3 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: company.primaryColor }} aria-hidden />
                      <Link href={`/empresas/${company.id}`} className="font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none">{company.brandName || company.name}</Link>
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-[13px] text-muted-foreground">{company.slug}</TableCell>
                  <TableCell className="text-muted-foreground" data-numeric>{company.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5")}</TableCell>
                  <TableCell className="text-right">{company._count.chargePoints}</TableCell>
                  <TableCell className="text-right">{company._count.users}</TableCell>
                  <TableCell className="pr-5">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${company.isActive ? "bg-success-soft text-success" : "bg-muted text-muted-foreground"}`}>{company.isActive ? "Ativa" : "Inativa"}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </>
  );
}
