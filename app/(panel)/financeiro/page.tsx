import { Wallet } from "lucide-react";

import { brl, plural } from "@/lib/chargers";
import { prisma } from "@/lib/db";
import { getAdminContext, transactionScope } from "@/lib/scope";
import { EmptyState } from "../../ui/empty-state";
import { PageHeader, Section } from "../../ui/page-header";
import { StatStrip } from "../../ui/stat-strip";
import { SettlementCreator, SettlementPaymentButton } from "./settlement-actions";

export const metadata = { title: "Financeiro" };

const settlementStatus = {
  PAID: { label: "Pago", style: "bg-success-soft text-success" },
  CANCELLED: { label: "Cancelado", style: "bg-danger-soft text-destructive" },
  PENDING: { label: "Pendente", style: "bg-warning-soft text-warning" },
} as const;

const date = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" });

export default async function FinancialPage() {
  const context = await getAdminContext();
  const companyWhere = context.companyId ? { id: context.companyId } : {};
  const entryWhere = context.companyId ? { companyId: context.companyId } : {};

  const [companies, pendingEntries, settlements, totals] = await Promise.all([
    prisma.company.findMany({ where: companyWhere, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.companyFinancialEntry.groupBy({ by: ["companyId"], where: { ...entryWhere, settlementId: null }, _sum: { amountCents: true }, _count: { _all: true } }),
    prisma.companySettlement.findMany({ where: entryWhere, include: { company: { select: { name: true } }, _count: { select: { entries: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.transaction.aggregate({ where: { paymentStatus: "APPROVED", ...transactionScope(context) }, _sum: { incomeCents: true, companyPayableCents: true, platformMarginCents: true } }),
  ]);

  const pendingByCompany = new Map(pendingEntries.map((entry) => [entry.companyId, entry]));
  const totalPending = pendingEntries.reduce((total, entry) => total + (entry._sum.amountCents ?? 0), 0);
  const pendingSettlements = settlements.filter((s) => s.status === "PENDING").reduce((total, s) => total + s.amountCents, 0);
  // A margem da plataforma não é informação da empresa cliente.
  const showMargin = context.isPlatform;

  return (
    <>
      <PageHeader
        title="Financeiro"
        description={showMargin ? "Vendas, margem da plataforma e valores devidos às empresas." : "Vendas e valores a receber da plataforma."}
        actions={context.isPlatform ? <SettlementCreator companies={context.companies.map(({ id, name }) => ({ id, name }))} /> : undefined}
      />

      <StatStrip
        stats={[
          { label: "Cobrado dos motoristas", value: brl.format((totals._sum.incomeCents ?? 0) / 100) },
          { label: context.isPlatform ? "Devido às empresas" : "A receber (total)", value: brl.format((totals._sum.companyPayableCents ?? 0) / 100) },
          showMargin ? { label: "Margem da plataforma", value: brl.format((totals._sum.platformMarginCents ?? 0) / 100) } : { label: "Repasses pendentes", value: brl.format(pendingSettlements / 100) },
          { label: "Ainda não consolidado", value: brl.format(totalPending / 100), hint: "Fora de qualquer período de repasse" },
        ]}
      />

      <Section title="Saldo por empresa" description="Valores ainda não incluídos em um período de repasse." className="mt-5">
        <div data-numeric>
          {companies.map((company) => {
            const pending = pendingByCompany.get(company.id);
            return (
              <div key={company.id} className="flex items-center gap-6 border-b px-5 py-3.5 text-sm last:border-0">
                <span className="min-w-0 flex-1 truncate font-medium">{company.name}</span>
                <span className="text-muted-foreground">{plural(pending?._count._all ?? 0, "recarga", "recargas")}</span>
                <span className="w-28 text-right font-semibold">{brl.format((pending?._sum.amountCents ?? 0) / 100)}</span>
              </div>
            );
          })}
          {companies.length === 0 && <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nenhuma empresa cadastrada.</p>}
        </div>
      </Section>

      <Section title="Períodos de repasse" description={`${brl.format(pendingSettlements / 100)} aguardando pagamento`} className="mt-5">
        {settlements.length === 0 ? (
          <EmptyState icon={Wallet} title="Nenhum período consolidado">{context.isPlatform ? "Use “Consolidar repasse” para fechar um período de uma empresa." : "Quando a plataforma consolidar um período, ele aparece aqui."}</EmptyState>
        ) : (
          <div data-numeric>
            {settlements.map((settlement) => {
              const status = settlementStatus[settlement.status];
              return (
                <div key={settlement.id} className="grid gap-2 border-b px-5 py-3.5 text-sm last:border-0 sm:grid-cols-[1fr_1fr_auto_auto_auto] sm:items-center sm:gap-4">
                  <strong className="font-medium">{settlement.company.name}</strong>
                  <span className="text-muted-foreground">{date.format(settlement.periodStart)} a {date.format(settlement.periodEnd)}</span>
                  <strong>{brl.format(settlement.amountCents / 100)}</strong>
                  <span className={`inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-medium ${status.style}`}>{status.label}</span>
                  {context.isPlatform && settlement.status === "PENDING" ? <SettlementPaymentButton id={settlement.id} /> : <span />}
                </div>
              );
            })}
          </div>
        )}
      </Section>
    </>
  );
}
