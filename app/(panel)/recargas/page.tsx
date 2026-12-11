import { BatteryCharging } from "lucide-react";

import type { Prisma } from "@/app/generated/prisma/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { brl, formatDateTime, kwh } from "@/lib/chargers";
import { prisma } from "@/lib/db";
import { getAdminContext, transactionScope } from "@/lib/scope";
import { EmptyState } from "../../ui/empty-state";
import { ListFilters } from "../../ui/list-filters";
import { PageHeader } from "../../ui/page-header";
import { Pagination } from "../../ui/pagination";

export const metadata = { title: "Recargas" };

const PAGE_SIZE = 25;
const statusLabel = { PENDING: "Em andamento", APPROVED: "Concluída", CANCELLED: "Cancelada", REFUNDED: "Estornada" } as const;
const statusStyle = { PENDING: "bg-warning-soft text-warning", APPROVED: "bg-success-soft text-success", CANCELLED: "bg-muted text-muted-foreground", REFUNDED: "bg-danger-soft text-destructive" } as const;

function duration(start: Date, stop: Date | null) {
  if (!stop) return "—";
  const minutes = Math.max(0, Math.round((stop.getTime() - start.getTime()) / 60000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

function dayBound(value: string | undefined, end: boolean) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T${end ? "23:59:59.999" : "00:00:00.000"}-03:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; from?: string; to?: string; page?: string }> }) {
  const context = await getAdminContext();
  const { q = "", status = "", from, to, page: pageParam } = await searchParams;
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);
  const term = q.trim().slice(0, 80);
  const start = dayBound(from, false);
  const end = dayBound(to, true);

  const where: Prisma.TransactionWhereInput = {
    ...transactionScope(context),
    ...(status in statusLabel ? { paymentStatus: status as keyof typeof statusLabel } : {}),
    ...(start || end ? { startTimestamp: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
    ...(term
      ? { OR: [{ user: { name: { contains: term, mode: "insensitive" } } }, { user: { email: { contains: term, mode: "insensitive" } } }, { connector: { chargePoint: { description: { contains: term, mode: "insensitive" } } } }] }
      : {}),
  };

  const [total, sessions] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      orderBy: { startTimestamp: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        startTimestamp: true,
        stopTimestamp: true,
        energyWh: true,
        incomeCents: true,
        paymentType: true,
        paymentStatus: true,
        user: { select: { name: true } },
        connector: { select: { connectorId: true, chargePoint: { select: { id: true, description: true, chargeBoxId: true } } } },
      },
    }),
  ]);

  return (
    <>
      <PageHeader title="Recargas" description="Histórico de sessões de carregamento da sua rede, com energia, valor e forma de pagamento." />
      <ListFilters
        className="mb-4"
        fields={[
          { name: "q", label: "Buscar", type: "search", placeholder: "Motorista, e-mail ou estação" },
          { name: "status", label: "Situação", type: "select", options: [{ value: "", label: "Todas" }, ...Object.entries(statusLabel).map(([value, label]) => ({ value, label }))] },
          { name: "from", label: "De", type: "date" },
          { name: "to", label: "Até", type: "date" },
        ]}
      />
      <div className="overflow-hidden rounded-xl border bg-card">
        {sessions.length === 0 ? (
          <EmptyState icon={BatteryCharging} title="Nenhuma recarga encontrada">Quando um motorista carregar em uma das estações, a sessão aparece aqui.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="pl-5">Início</TableHead>
                <TableHead>Estação</TableHead>
                <TableHead>Motorista</TableHead>
                <TableHead>Duração</TableHead>
                <TableHead className="text-right">Energia</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead>Pagamento</TableHead>
                <TableHead className="pr-5">Situação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sessions.map((session) => (
                <TableRow key={session.id}>
                  <TableCell className="whitespace-nowrap pl-5">{formatDateTime(session.startTimestamp)}</TableCell>
                  <TableCell>
                    {session.connector.chargePoint.description || session.connector.chargePoint.chargeBoxId}
                    <span className="text-muted-foreground"> · conector {session.connector.connectorId}</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{session.user?.name ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{duration(session.startTimestamp, session.stopTimestamp)}</TableCell>
                  <TableCell className="text-right">{session.energyWh !== null ? kwh(session.energyWh) : "—"}</TableCell>
                  <TableCell className="text-right">{session.incomeCents !== null ? brl.format(session.incomeCents / 100) : "—"}</TableCell>
                  <TableCell>{session.paymentType === "WALLET" ? "Carteira" : "Cartão"}</TableCell>
                  <TableCell className="pr-5"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle[session.paymentStatus]}`}>{statusLabel[session.paymentStatus]}</span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {total > 0 && <Pagination page={page} pageSize={PAGE_SIZE} total={total} params={{ q: term, status, from, to }} />}
      </div>
    </>
  );
}
