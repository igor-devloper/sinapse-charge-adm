import { Users } from "lucide-react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { prisma } from "@/lib/db";
import { getAdminContext } from "@/lib/scope";
import { EmptyState } from "../../ui/empty-state";
import { ListFilters } from "../../ui/list-filters";
import { PageHeader } from "../../ui/page-header";
import { Pagination } from "../../ui/pagination";
import { TabsNav } from "../../ui/tabs-nav";
import { UserRegistration } from "./user-registration";

export const metadata = { title: "Usuários" };

const PAGE_SIZE = 25;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ aba?: string; q?: string; page?: string }> }) {
  const context = await getAdminContext();
  const { aba, q = "", page: pageParam } = await searchParams;
  const tab = aba === "admins" ? "admins" : "motoristas";
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);
  const term = q.trim().slice(0, 80);

  const where = {
    role: tab === "admins" ? ("COMPANY_ADMIN" as const) : ("DRIVER" as const),
    ...(context.companyId ? { companyId: context.companyId } : {}),
    ...(term ? { OR: [{ name: { contains: term, mode: "insensitive" as const } }, { email: { contains: term, mode: "insensitive" as const } }] } : {}),
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: { id: true, name: true, email: true, phone: true, createdAt: true, company: { select: { name: true } }, _count: { select: { transactions: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  const showCompany = context.isPlatform && !context.company;

  return (
    <>
      <PageHeader
        title="Usuários"
        description={tab === "admins" ? "Quem administra o painel de cada empresa." : "Motoristas cadastrados no aplicativo da empresa."}
        actions={context.isPlatform ? <UserRegistration companies={context.companies.map(({ id, name }) => ({ id, name }))} defaultCompanyId={context.companyId} /> : undefined}
      />
      <TabsNav base="/usuarios" current={tab} tabs={[{ key: "motoristas", label: "Motoristas" }, { key: "admins", label: "Administradores" }]} />
      <ListFilters className="mb-4" fields={[{ name: "q", label: "Buscar", type: "search", placeholder: "Nome ou e-mail" }]} />
      <div className="overflow-hidden rounded-xl border bg-card">
        {users.length === 0 ? (
          <EmptyState icon={Users} title={term ? "Ninguém encontrado" : tab === "admins" ? "Nenhum administrador" : "Nenhum motorista ainda"}>
            {tab === "motoristas" ? "Os motoristas aparecem aqui quando criarem a conta no aplicativo da empresa." : "Cadastre um administrador para dar acesso a este painel."}
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="pl-5">Nome</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Telefone</TableHead>
                {showCompany && <TableHead>Empresa</TableHead>}
                {tab === "motoristas" && <TableHead className="text-right">Recargas</TableHead>}
                <TableHead className="pr-5 text-right">Desde</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="pl-5 font-medium">{user.name}</TableCell>
                  <TableCell className="text-muted-foreground">{user.email}</TableCell>
                  <TableCell className="text-muted-foreground">{user.phone || "—"}</TableCell>
                  {showCompany && <TableCell className="text-muted-foreground">{user.company?.name ?? "App Sinapse"}</TableCell>}
                  {tab === "motoristas" && <TableCell className="text-right">{user._count.transactions}</TableCell>}
                  <TableCell className="pr-5 text-right text-muted-foreground">{new Intl.DateTimeFormat("pt-BR").format(user.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {total > 0 && <Pagination page={page} pageSize={PAGE_SIZE} total={total} params={{ aba: tab, q: term }} />}
      </div>
    </>
  );
}
