import Link from "next/link";
import { BarChart3 } from "lucide-react";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { chargerRanking, dailySeries, shortDate, totals } from "@/lib/analytics";
import { brl, kwh } from "@/lib/chargers";
import { getAdminContext } from "@/lib/scope";
import { BarChart } from "../../ui/bar-chart";
import { EmptyState } from "../../ui/empty-state";
import { ListFilters } from "../../ui/list-filters";
import { PageHeader, Section } from "../../ui/page-header";
import { StatStrip } from "../../ui/stat-strip";

export const metadata = { title: "Relatórios" };

const PERIODS = [{ value: "7", label: "Últimos 7 dias" }, { value: "28", label: "Últimos 28 dias" }, { value: "90", label: "Últimos 90 dias" }];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const context = await getAdminContext();
  const { periodo } = await searchParams;
  const days = PERIODS.some((item) => item.value === periodo) ? Number(periodo) : 28;
  const filter = { companyId: context.companyId };

  const [series, ranking] = await Promise.all([dailySeries(filter, days), chargerRanking(filter, days, 100)]);
  const sum = totals(series);
  const average = sum.sessions ? sum.energyWh / sum.sessions : 0;
  const showCompany = context.isPlatform && !context.company;
  const maxEnergy = Math.max(...ranking.map((item) => item.energyWh), 1);

  return (
    <>
      <PageHeader title="Relatórios" description="Consumo de energia, receita e desempenho por estação no período escolhido." />
      <ListFilters className="mb-4" fields={[{ name: "periodo", label: "Período", type: "select", options: PERIODS, defaultValue: "28" }]} />

      <StatStrip
        stats={[
          { label: "Energia entregue", value: kwh(sum.energyWh), hint: `${days} dias` },
          { label: "Recargas", value: String(sum.sessions) },
          { label: "Energia por recarga", value: kwh(average), hint: "Média do período" },
          { label: "Receita", value: brl.format(sum.incomeCents / 100), hint: "Recargas aprovadas" },
        ]}
      />

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Section title="Energia por dia" description="kWh entregues">
          <div className="p-5">
            <BarChart
              ariaLabel={`Energia entregue por dia em ${days} dias: ${kwh(sum.energyWh)}`}
              data={series.map((point) => ({ label: shortDate(point.date), value: point.energyWh, tooltip: `${shortDate(point.date)} · ${kwh(point.energyWh)}` }))}
              formatMax={(value) => (value >= 1000 ? `${Math.round(value / 1000)} kWh` : `${Math.round(value)} Wh`)}
            />
          </div>
        </Section>
        <Section title="Receita por dia" description="Recargas aprovadas">
          <div className="p-5">
            <BarChart
              ariaLabel={`Receita por dia em ${days} dias: ${brl.format(sum.incomeCents / 100)}`}
              data={series.map((point) => ({ label: shortDate(point.date), value: point.incomeCents, tooltip: `${shortDate(point.date)} · ${brl.format(point.incomeCents / 100)}` }))}
              formatMax={(value) => brl.format(value / 100).replace(/,00$/, "")}
            />
          </div>
        </Section>
      </div>

      <Section title="Desempenho por estação" description="Ordenado por energia entregue" className="mt-5">
        {ranking.length === 0 ? (
          <EmptyState icon={BarChart3} title="Sem recargas no período">Escolha um período maior ou aguarde as primeiras recargas.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="pl-5">Estação</TableHead>
                {showCompany && <TableHead>Empresa</TableHead>}
                <TableHead className="w-[28%]">Energia</TableHead>
                <TableHead className="text-right">Recargas</TableHead>
                <TableHead className="pr-5 text-right">Receita</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ranking.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="pl-5 font-medium"><Link href={`/carregadores/${item.id}`} className="hover:underline">{item.name}</Link></TableCell>
                  {showCompany && <TableCell className="text-muted-foreground">{item.company}</TableCell>}
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-brand" style={{ width: `${(item.energyWh / maxEnergy) * 100}%` }} /></div>
                      <span className="w-20 text-right text-sm">{kwh(item.energyWh)}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">{item.sessions}</TableCell>
                  <TableCell className="pr-5 text-right">{brl.format(item.incomeCents / 100)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>
    </>
  );
}
