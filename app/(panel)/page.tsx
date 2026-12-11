import Link from "next/link";
import { ArrowRight, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { chargerRanking, dailySeries, shortDate, totals } from "@/lib/analytics";
import { brl, chargerState, EVENT_TYPE_LABEL, formatDateTime, kwh, plural } from "@/lib/chargers";
import { prisma } from "@/lib/db";
import { queryEvents } from "@/lib/events";
import { chargePointScope, getAdminContext, transactionScope } from "@/lib/scope";
import { BarChart } from "../ui/bar-chart";
import { EmptyState } from "../ui/empty-state";
import { PageHeader, Section } from "../ui/page-header";
import { StatStrip } from "../ui/stat-strip";
import { StatusBadge } from "../ui/status-badge";

export const metadata = { title: "Visão geral" };

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  return hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
}

export default async function OverviewPage() {
  const context = await getAdminContext();
  const now = new Date();
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [chargers, series, monthRevenue, events, ranking] = await Promise.all([
    prisma.chargePoint.findMany({
      where: chargePointScope(context),
      select: { id: true, description: true, chargeBoxId: true, addressCity: true, addressState: true, pairedAt: true, lastHeartbeatAt: true, isActive: true, connectors: { select: { status: true } } },
      orderBy: { createdAt: "desc" },
    }),
    dailySeries({ companyId: context.companyId }, 28),
    prisma.transaction.aggregate({
      where: { ...transactionScope(context), startTimestamp: { gte: startOfMonth }, paymentStatus: "APPROVED" },
      _sum: { incomeCents: true },
    }),
    queryEvents({ companyId: context.companyId, limit: 8 }),
    chargerRanking({ companyId: context.companyId }, 28, 5),
  ]);

  const states = chargers.map((charger) => ({ charger, state: chargerState(charger, now.getTime()) }));
  const online = states.filter(({ state }) => state === "AVAILABLE" || state === "IN_USE" || state === "FAULTED").length;
  const needAttention = states.filter(({ state }) => state === "OFFLINE" || state === "FAULTED" || state === "PENDING");
  const today = series[series.length - 1];
  const period = totals(series);
  const firstName = context.user.name.split(" ")[0];

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        description={context.company ? `Empresa: ${context.company.brandName || context.company.name}` : "Visão consolidada de todas as empresas da plataforma."}
        actions={
          <Button asChild>
            <Link href="/carregadores/novo"><Zap aria-hidden /> Novo carregador</Link>
          </Button>
        }
      />

      <StatStrip
        stats={[
          { label: "Estações online", value: `${online} de ${chargers.length}`, hint: chargers.length - online > 0 ? `${chargers.length - online} sem conexão` : "Rede completa" },
          { label: "Recargas hoje", value: String(today?.sessions ?? 0), hint: "Iniciadas desde 00h" },
          { label: "Energia hoje", value: kwh(today?.energyWh ?? 0), hint: `${kwh(period.energyWh)} em 28 dias` },
          { label: "Receita do mês", value: brl.format((monthRevenue._sum.incomeCents ?? 0) / 100), hint: "Recargas aprovadas" },
        ]}
      />

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Section title="Consumo de energia" description="kWh entregues por dia, últimos 28 dias" className="p-0" actions={<Link href="/relatorios" className="text-sm font-medium underline-offset-4 hover:underline">Ver relatórios</Link>}>
          <div className="p-5">
            <BarChart
              ariaLabel={`Energia entregue por dia nos últimos 28 dias, total de ${kwh(period.energyWh)}`}
              data={series.map((point) => ({ label: shortDate(point.date), value: point.energyWh, tooltip: `${shortDate(point.date)} · ${kwh(point.energyWh)} · ${plural(point.sessions, "recarga", "recargas")}` }))}
              formatMax={(value) => (value >= 1000 ? `${Math.round(value / 1000)} kWh` : `${Math.round(value)} Wh`)}
            />
          </div>
        </Section>

        <Section title="Precisam de atenção" description="Offline, com falha ou aguardando o primeiro contato">
          {needAttention.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">{chargers.length === 0 ? "Cadastre o primeiro carregador para começar." : "Tudo certo: nenhuma estação com problema."}</p>
          ) : (
            <ul className="divide-y">
              {needAttention.slice(0, 6).map(({ charger, state }) => (
                <li key={charger.id}>
                  <Link href={`/carregadores/${charger.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/60">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{charger.description || charger.chargeBoxId}</span>
                      <span className="block truncate text-xs text-muted-foreground">{[charger.addressCity, charger.addressState].filter(Boolean).join(", ") || "Local não informado"}</span>
                    </span>
                    <StatusBadge state={state} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Section title="Mais utilizadas" description="Por energia entregue nos últimos 28 dias">
          {ranking.length === 0 ? (
            <EmptyState icon={Zap} title="Sem recargas no período">As estações mais usadas aparecem aqui assim que houver recargas.</EmptyState>
          ) : (
            <ol data-numeric className="divide-y">
              {ranking.map((item, index) => (
                <li key={item.id}>
                  <Link href={`/carregadores/${item.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/60">
                    <span className="w-5 text-sm text-muted-foreground">{index + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.name}</span>
                    <span className="text-sm">{kwh(item.energyWh)}</span>
                    <span className="w-24 text-right text-sm text-muted-foreground">{brl.format(item.incomeCents / 100)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Section>

        <Section title="Atividade recente" actions={<Link href="/logs" className="inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline">Todos os logs <ArrowRight className="size-3.5" aria-hidden /></Link>}>
          {events.items.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">Os eventos dos carregadores aparecem aqui.</p>
          ) : (
            <ul className="divide-y">
              {events.items.map((event) => (
                <li key={event.id} className="px-5 py-3">
                  <p className="text-sm">{event.message}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {event.chargePoint.description || event.chargePoint.chargeBoxId} · {EVENT_TYPE_LABEL[event.type] ?? event.type} · {formatDateTime(event.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
