import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell } from "../ui/app-shell";
import {
  SettlementCreator,
  SettlementPaymentButton,
} from "./settlement-actions";

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export default async function FinancialPage() {
  const user = await requireUser();
  if (user.role === "DRIVER") redirect("/");
  const companyWhere =
    user.role === "COMPANY_ADMIN" ? { id: user.companyId! } : {};
  const entryWhere =
    user.role === "COMPANY_ADMIN" ? { companyId: user.companyId! } : {};

  const [companies, pendingEntries, settlements, totals] = await Promise.all([
    prisma.company.findMany({
      where: companyWhere,
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.companyFinancialEntry.groupBy({
      by: ["companyId"],
      where: { ...entryWhere, settlementId: null },
      _sum: { amountCents: true },
      _count: { _all: true },
    }),
    prisma.companySettlement.findMany({
      where: entryWhere,
      include: {
        company: { select: { name: true } },
        _count: { select: { entries: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.transaction.aggregate({
      where: {
        paymentStatus: "APPROVED",
        ...(user.role === "COMPANY_ADMIN"
          ? { connector: { chargePoint: { companyId: user.companyId! } } }
          : {}),
      },
      _sum: {
        incomeCents: true,
        companyPayableCents: true,
        platformMarginCents: true,
      },
    }),
  ]);

  const pendingByCompany = new Map(
    pendingEntries.map((entry) => [entry.companyId, entry]),
  );
  const totalPending = pendingEntries.reduce(
    (total, entry) => total + (entry._sum.amountCents ?? 0),
    0,
  );
  const pendingSettlements = settlements
    .filter((settlement) => settlement.status === "PENDING")
    .reduce((total, settlement) => total + settlement.amountCents, 0);

  return (
    <AppShell active="Financeiro" user={user}>
      <main className="mx-auto max-w-[1480px] p-5 sm:p-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold text-cyan-700">Conciliação</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-[-.04em] text-slate-950">
              Financeiro
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Acompanhe vendas, margem da Sinapse e valores devidos às empresas.
            </p>
          </div>
          {user.role === "PLATFORM_ADMIN" ? (
            <SettlementCreator companies={companies} />
          ) : null}
        </header>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Cobrado dos usuários", totals._sum.incomeCents ?? 0],
            ["Devido às empresas", totals._sum.companyPayableCents ?? 0],
            ["Margem bruta Sinapse", totals._sum.platformMarginCents ?? 0],
            ["Pendente de consolidação", totalPending],
          ].map(([label, amount]) => (
            <article
              key={String(label)}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,.04)]"
            >
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <p className="mt-2 font-display text-2xl font-bold text-slate-950">
                {currency.format(Number(amount) / 100)}
              </p>
            </article>
          ))}
        </section>

        <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,.04)]">
          <div className="border-b border-slate-100 p-5">
            <h2 className="font-display text-lg font-bold text-slate-950">
              Saldo por empresa
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Valores ainda não incluídos em um período de repasse.
            </p>
          </div>
          <div className="grid grid-cols-[1fr_auto_auto] gap-4 bg-slate-50 px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <span>Empresa</span>
            <span>Recargas</span>
            <span>A repassar</span>
          </div>
          {companies.map((company) => {
            const pending = pendingByCompany.get(company.id);
            return (
              <div
                key={company.id}
                className="grid grid-cols-[1fr_auto_auto] gap-8 border-t border-slate-100 px-5 py-4 text-sm"
              >
                <strong className="text-slate-800">{company.name}</strong>
                <span className="text-slate-500">
                  {pending?._count._all ?? 0}
                </span>
                <strong className="text-slate-950">
                  {currency.format((pending?._sum.amountCents ?? 0) / 100)}
                </strong>
              </div>
            );
          })}
        </section>

        <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,.04)]">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">
                Períodos de repasse
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {currency.format(pendingSettlements / 100)} aguardando pagamento
              </p>
            </div>
          </div>
          {settlements.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              Nenhum período consolidado.
            </p>
          ) : (
            settlements.map((settlement) => (
              <div
                key={settlement.id}
                className="grid gap-3 border-t border-slate-100 px-5 py-4 text-sm sm:grid-cols-[1fr_1fr_auto_auto_auto] sm:items-center"
              >
                <strong>{settlement.company.name}</strong>
                <span className="text-slate-500">
                  {new Intl.DateTimeFormat("pt-BR").format(
                    settlement.periodStart,
                  )}{" "}
                  a{" "}
                  {new Intl.DateTimeFormat("pt-BR").format(
                    settlement.periodEnd,
                  )}
                </span>
                <strong>{currency.format(settlement.amountCents / 100)}</strong>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${settlement.status === "PAID" ? "bg-emerald-50 text-emerald-700" : settlement.status === "CANCELLED" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}
                >
                  {settlement.status === "PAID"
                    ? "Pago"
                    : settlement.status === "CANCELLED"
                      ? "Cancelado"
                      : "Pendente"}
                </span>
                {user.role === "PLATFORM_ADMIN" &&
                settlement.status === "PENDING" ? (
                  <SettlementPaymentButton id={settlement.id} />
                ) : (
                  <span />
                )}
              </div>
            ))
          )}
        </section>
      </main>
    </AppShell>
  );
}
