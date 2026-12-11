import Link from "next/link";
import { FileDown, ScrollText } from "lucide-react";

import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { EVENT_TYPE_LABEL, formatDateTime } from "@/lib/chargers";
import { queryEvents } from "@/lib/events";
import { chargePointScope, getAdminContext } from "@/lib/scope";
import { EmptyState } from "../../ui/empty-state";
import { ListFilters } from "../../ui/list-filters";
import { PageHeader, Section } from "../../ui/page-header";

export const metadata = { title: "Logs" };

type Search = { charger?: string; type?: string; from?: string; to?: string; cursor?: string };

export default async function LogsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const context = await getAdminContext();
  const search = await searchParams;
  const chargers = await prisma.chargePoint.findMany({ where: chargePointScope(context), select: { id: true, description: true, chargeBoxId: true }, orderBy: { description: "asc" }, take: 500 });
  // Filtro de carregador vindo da URL só vale se ele está no escopo do usuário.
  const chargePointId = chargers.some((item) => item.id === search.charger) ? search.charger : undefined;
  const { items, nextCursor } = await queryEvents({ companyId: context.companyId, chargePointId, type: search.type, from: search.from, to: search.to, cursor: search.cursor, limit: 50 });

  const keep = { ...(search.charger ? { charger: search.charger } : {}), ...(search.type ? { type: search.type } : {}), ...(search.from ? { from: search.from } : {}), ...(search.to ? { to: search.to } : {}) };
  const csv = new URLSearchParams({ format: "csv", ...keep, ...(context.companyId ? { companyId: context.companyId } : {}) });
  const more = new URLSearchParams({ ...keep, ...(nextCursor ? { cursor: nextCursor } : {}) });

  return (
    <>
      <PageHeader
        title="Logs"
        description="Tudo que os carregadores reportam: conexões, status, recargas e erros. Guardados por 90 dias."
        actions={<Button asChild variant="outline"><a href={`/api/admin/events?${csv}`} download="logs.csv"><FileDown aria-hidden /> Baixar CSV</a></Button>}
      />
      <ListFilters
        className="mb-4"
        fields={[
          { name: "charger", label: "Carregador", type: "select", options: [{ value: "", label: "Todos" }, ...chargers.map((item) => ({ value: item.id, label: item.description || item.chargeBoxId }))] },
          { name: "type", label: "Tipo", type: "select", options: [{ value: "", label: "Todos" }, ...Object.entries(EVENT_TYPE_LABEL).map(([value, label]) => ({ value, label }))] },
          { name: "from", label: "De", type: "date" },
          { name: "to", label: "Até", type: "date" },
        ]}
      />
      <Section>
        {items.length === 0 ? (
          <EmptyState icon={ScrollText} title="Sem eventos para este filtro">Amplie o período ou escolha outro carregador.</EmptyState>
        ) : (
          <ol className="divide-y" data-numeric>
            {items.map((event) => (
              <li key={event.id} className="grid gap-1 px-5 py-3 lg:grid-cols-[10rem_9rem_14rem_1fr] lg:items-baseline lg:gap-4">
                <time dateTime={event.createdAt.toISOString()} className="text-xs text-muted-foreground">{formatDateTime(event.createdAt)}</time>
                <span className={`text-xs font-medium ${event.type === "ERROR" || event.type === "REJECTED" ? "text-destructive" : "text-muted-foreground"}`}>{EVENT_TYPE_LABEL[event.type] ?? event.type}</span>
                <Link href={`/carregadores/${event.chargePoint.id}?aba=logs`} className="truncate text-sm font-medium hover:underline">{event.chargePoint.description || event.chargePoint.chargeBoxId}</Link>
                <span className="min-w-0 text-sm">{event.message}</span>
              </li>
            ))}
          </ol>
        )}
        {nextCursor && (
          <div className="border-t p-4 text-center">
            <Button asChild variant="outline" size="sm"><Link href={`/logs?${more}`} scroll={false}>Carregar mais</Link></Button>
          </div>
        )}
      </Section>
    </>
  );
}
