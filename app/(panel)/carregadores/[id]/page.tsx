import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileDown, Printer, ScrollText } from "lucide-react";

import type { Prisma } from "@/app/generated/prisma/client";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dailySeries, shortDate, totals } from "@/lib/analytics";
import { brl, chargerState, EVENT_TYPE_LABEL, formatDateTime, formatRelative, kwh, OCPP_STATUS_LABEL, plural } from "@/lib/chargers";
import { isProvisionalChargeBoxId, pairingUrl } from "@/lib/codes";
import { prisma } from "@/lib/db";
import { queryEvents } from "@/lib/events";
import { qrSvg, stationUrl } from "@/lib/qr";
import { getAdminContext } from "@/lib/scope";
import { BarChart } from "../../../ui/bar-chart";
import { CopyButton } from "../../../ui/copy-button";
import { EmptyState } from "../../../ui/empty-state";
import { ListFilters } from "../../../ui/list-filters";
import { PageHeader, Section } from "../../../ui/page-header";
import { StatusBadge } from "../../../ui/status-badge";
import { TabsNav } from "../../../ui/tabs-nav";
import { ConnectionPanel } from "./connection-panel";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Carregador" };

const TABS = [
  { key: "visao", label: "Visão geral" },
  { key: "logs", label: "Logs" },
  { key: "qr", label: "QR code" },
  { key: "conexao", label: "Conexão" },
  { key: "config", label: "Configurações" },
];

const connectorDot = { AVAILABLE: "bg-success", OCCUPIED: "bg-warning", FAULTED: "bg-destructive", UNAVAILABLE: "bg-[#9a9386]" } as const;
const connectorLabel = { AVAILABLE: "Livre", OCCUPIED: "Ocupado", FAULTED: "Com falha", UNAVAILABLE: "Indisponível" } as const;

type Search = { aba?: string; type?: string; from?: string; to?: string; cursor?: string };

export default async function ChargerDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const context = await getAdminContext();
  const { id } = await params;
  const search = await searchParams;
  const tab = TABS.some((item) => item.key === search.aba) ? search.aba! : "visao";

  const charger = await prisma.chargePoint.findUnique({
    where: { id },
    include: { connectors: { orderBy: { connectorId: "asc" } }, pricingProfile: true, company: { select: { name: true } } },
  });
  // Outra empresa = mesma resposta que "não existe".
  if (!charger || (!context.isPlatform && charger.companyId !== context.companyId)) notFound();

  const state = chargerState(charger);
  const title = charger.description || charger.chargeBoxId;

  return (
    <>
      <PageHeader
        back={<Link href="/carregadores" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Carregadores</Link>}
        title={title}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <StatusBadge state={state} />
            <span data-numeric>QR {charger.publicCode}</span>
            {context.isPlatform && <span>{charger.company.name}</span>}
            {[charger.addressCity, charger.addressState].filter(Boolean).length > 0 && <span>{[charger.addressCity, charger.addressState].filter(Boolean).join(", ")}</span>}
          </span>
        }
        actions={
          <Button asChild variant="outline">
            <Link href={`/imprimir/carregador/${charger.id}`} target="_blank"><Printer aria-hidden /> Imprimir QR</Link>
          </Button>
        }
      />
      <TabsNav base={`/carregadores/${charger.id}`} current={tab} tabs={TABS} />

      {tab === "visao" && <Overview chargerId={charger.id} charger={charger} />}
      {tab === "logs" && <Logs chargerId={charger.id} publicCode={charger.publicCode} search={search} />}
      {tab === "qr" && <QrTab chargerId={charger.id} publicCode={charger.publicCode} title={title} />}
      {tab === "conexao" && (
        <Section>
          <ConnectionPanel
            chargerId={charger.id}
            pairingUrl={pairingUrl(charger.pairingToken)}
            chargeBoxId={charger.chargeBoxId}
            provisional={isProvisionalChargeBoxId(charger.chargeBoxId)}
            paired={!!charger.pairedAt}
            vendor={charger.vendor}
            model={charger.model}
            firmwareVersion={charger.firmwareVersion}
            serialNumber={charger.serialNumber}
            lastConnectedAt={charger.lastConnectedAt?.toISOString() ?? null}
            discovered={
              context.isPlatform && !charger.pairedAt
                ? (await prisma.discoveredChargePoint.findMany({ orderBy: { lastSeenAt: "desc" }, take: 20 })).map((item) => ({ id: item.id, chargeBoxId: item.chargeBoxId, vendor: item.vendor, model: item.model, lastSeenAt: item.lastSeenAt.toISOString() }))
                : []
            }
          />
        </Section>
      )}
      {tab === "config" && (
        <Section>
          <SettingsForm
            chargerId={charger.id}
            initial={{
              description: charger.description ?? "",
              addressStreet: charger.addressStreet ?? "",
              addressCity: charger.addressCity ?? "",
              addressState: charger.addressState ?? "",
              latitude: charger.latitude,
              longitude: charger.longitude,
              isPublic: charger.isPublic,
              isActive: charger.isActive,
              pricePerKwhCents: charger.pricingProfile?.pricePerKwhCents ?? null,
              costPerKwhCents: charger.pricingProfile?.costPerKwhCents ?? null,
            }}
          />
        </Section>
      )}
    </>
  );
}

type ChargerWithRelations = Prisma.ChargePointGetPayload<{ include: { connectors: true; pricingProfile: true; company: { select: { name: true } } } }>;

async function Overview({ chargerId, charger }: { chargerId: string; charger: ChargerWithRelations }) {
  const [series, sessions] = await Promise.all([
    dailySeries({ chargePointId: chargerId }, 28),
    prisma.transaction.findMany({
      where: { connector: { chargePointId: chargerId } },
      orderBy: { startTimestamp: "desc" },
      take: 10,
      select: { id: true, startTimestamp: true, stopTimestamp: true, energyWh: true, incomeCents: true, paymentStatus: true, connector: { select: { connectorId: true } }, user: { select: { name: true } } },
    }),
  ]);
  const period = totals(series);
  const statusLabel = { PENDING: "Em andamento", APPROVED: "Concluída", CANCELLED: "Cancelada", REFUNDED: "Estornada" } as const;

  return (
    <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
      <div className="space-y-5">
        <Section title="Consumo de energia" description={`${kwh(period.energyWh)} em ${plural(period.sessions, "recarga", "recargas")} nos últimos 28 dias`}>
          <div className="p-5">
            <BarChart
              ariaLabel={`Energia entregue por dia nos últimos 28 dias: ${kwh(period.energyWh)}`}
              data={series.map((point) => ({ label: shortDate(point.date), value: point.energyWh, tooltip: `${shortDate(point.date)} · ${kwh(point.energyWh)} · ${plural(point.sessions, "recarga", "recargas")}` }))}
              formatMax={(value) => (value >= 1000 ? `${Math.round(value / 1000)} kWh` : `${Math.round(value)} Wh`)}
            />
          </div>
        </Section>

        <Section title="Últimas recargas">
          {sessions.length === 0 ? (
            <EmptyState icon={ScrollText} title="Nenhuma recarga ainda">As recargas feitas nesta estação aparecem aqui.</EmptyState>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="pl-5">Início</TableHead>
                  <TableHead>Motorista</TableHead>
                  <TableHead className="text-right">Energia</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="pr-5">Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell className="pl-5">{formatDateTime(session.startTimestamp)}</TableCell>
                    <TableCell className="text-muted-foreground">{session.user?.name ?? "—"}</TableCell>
                    <TableCell className="text-right">{session.energyWh !== null ? kwh(session.energyWh) : "—"}</TableCell>
                    <TableCell className="text-right">{session.incomeCents !== null ? brl.format(session.incomeCents / 100) : "—"}</TableCell>
                    <TableCell className="pr-5">{statusLabel[session.paymentStatus]}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Section>
      </div>

      <div className="space-y-5">
        <Section title="Conectores">
          <ul className="divide-y">
            {charger.connectors.map((connector) => (
              <li key={connector.id} className="flex items-center gap-3 px-5 py-3.5">
                <span className={`size-2.5 rounded-full ${connectorDot[connector.status]}`} aria-hidden />
                <span className="flex-1 text-sm font-medium">Conector {connector.connectorId} <span className="font-normal text-muted-foreground">· {connector.type}</span></span>
                <span className="text-sm text-muted-foreground">{connector.ocppStatus ? OCPP_STATUS_LABEL[connector.ocppStatus] ?? connector.ocppStatus : connectorLabel[connector.status]}</span>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Equipamento">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 p-5 text-sm" data-numeric>
            <Info label="Último sinal" value={charger.pairedAt ? formatRelative(charger.lastHeartbeatAt) : "Aguardando conexão"} />
            <Info label="Tarifa" value={charger.pricingProfile ? `${brl.format(charger.pricingProfile.pricePerKwhCents / 100)}/kWh` : "Não definida"} />
            <Info label="Fabricante" value={charger.vendor} />
            <Info label="Modelo" value={charger.model} />
            <Info label="Firmware" value={charger.firmwareVersion} />
            <Info label="Série" value={charger.serialNumber} mono />
            <Info label="ID OCPP" value={isProvisionalChargeBoxId(charger.chargeBoxId) ? "Definido no pareamento" : charger.chargeBoxId} mono />
            <Info label="Cadastro" value={new Intl.DateTimeFormat("pt-BR").format(charger.createdAt)} />
          </dl>
        </Section>
      </div>
    </div>
  );
}

function Info({ label, value, mono = false }: { label: string; value: string | null; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`truncate ${mono ? "font-mono text-[13px]" : ""}`} title={value ?? undefined}>{value || "—"}</dd>
    </div>
  );
}

async function Logs({ chargerId, publicCode, search }: { chargerId: string; publicCode: string; search: Search }) {
  const { items, nextCursor } = await queryEvents({ chargePointId: chargerId, type: search.type, from: search.from, to: search.to, cursor: search.cursor, limit: 50 });
  const csvQuery = new URLSearchParams({ format: "csv", ...(search.type ? { type: search.type } : {}), ...(search.from ? { from: search.from } : {}), ...(search.to ? { to: search.to } : {}) });
  const more = new URLSearchParams({ aba: "logs", ...(search.type ? { type: search.type } : {}), ...(search.from ? { from: search.from } : {}), ...(search.to ? { to: search.to } : {}), ...(nextCursor ? { cursor: nextCursor } : {}) });

  return (
    <Section
      title="Log do carregador"
      description="Conexões, status dos conectores, recargas e alterações de configuração."
      actions={
        <Button asChild variant="outline" size="sm">
          <a href={`/api/admin/chargers/${chargerId}/events?${csvQuery}`} download={`log-${publicCode}.csv`}><FileDown aria-hidden /> Baixar CSV</a>
        </Button>
      }
    >
      <div className="border-b p-5">
        <ListFilters
          fields={[
            { name: "type", label: "Tipo", type: "select", options: [{ value: "", label: "Todos" }, ...Object.entries(EVENT_TYPE_LABEL).map(([value, label]) => ({ value, label }))] },
            { name: "from", label: "De", type: "date" },
            { name: "to", label: "Até", type: "date" },
          ]}
        />
      </div>
      {items.length === 0 ? (
        <EmptyState icon={ScrollText} title="Sem eventos no período">Os eventos aparecem assim que o carregador se conectar ou receber comandos.</EmptyState>
      ) : (
        <ol className="divide-y" data-numeric>
          {items.map((event) => (
            <li key={event.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:gap-4">
              <time dateTime={event.createdAt.toISOString()} className="w-40 shrink-0 text-xs text-muted-foreground">{formatDateTime(event.createdAt)}</time>
              <span className={`w-36 shrink-0 text-xs font-medium ${event.type === "ERROR" || event.type === "REJECTED" ? "text-destructive" : "text-muted-foreground"}`}>{EVENT_TYPE_LABEL[event.type] ?? event.type}</span>
              <span className="min-w-0 flex-1 text-sm">{event.message}</span>
            </li>
          ))}
        </ol>
      )}
      {nextCursor && (
        <div className="border-t p-4 text-center">
          <Button asChild variant="outline" size="sm"><Link href={`/carregadores/${chargerId}?${more}`} scroll={false}>Carregar mais</Link></Button>
        </div>
      )}
    </Section>
  );
}

async function QrTab({ chargerId, publicCode, title }: { chargerId: string; publicCode: string; title: string }) {
  const url = await stationUrl(publicCode);
  const svg = await qrSvg(url);
  return (
    <Section title="QR code da estação" description="Imprima e cole ao lado do carregador depois de configurar. O motorista aponta a câmera e chega nesta estação, já com a marca da sua empresa.">
      <div className="grid gap-8 p-5 sm:grid-cols-[220px_1fr] sm:p-6">
        <div className="w-full max-w-[220px] rounded-xl border bg-white p-3 [&>svg]:size-full" role="img" aria-label={`QR code de ${title}`} dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="min-w-0 space-y-5">
          <div>
            <p className="text-xs text-muted-foreground">Código da estação</p>
            <p data-numeric className="font-display text-4xl font-bold tracking-[0.14em]">{publicCode}</p>
            <p className="mt-1 text-xs text-muted-foreground">O motorista também pode digitar este código no aplicativo.</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Link do QR</p>
            <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="min-w-0 flex-1 break-all rounded-lg bg-muted px-3 py-2 font-mono text-xs">{url}</code>
              <CopyButton value={url} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild><Link href={`/imprimir/carregador/${chargerId}`} target="_blank"><Printer aria-hidden /> Imprimir etiqueta A4</Link></Button>
            <Button asChild variant="outline"><a href={`/api/admin/chargers/${chargerId}/qr?format=png`} download><Download aria-hidden /> PNG</a></Button>
            <Button asChild variant="outline"><a href={`/api/admin/chargers/${chargerId}/qr?format=svg`} download><Download aria-hidden /> SVG (vetor)</a></Button>
          </div>
        </div>
      </div>
    </Section>
  );
}
