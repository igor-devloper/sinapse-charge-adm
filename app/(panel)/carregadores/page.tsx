import Link from "next/link";
import { Plus, Radar, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { chargerRanking } from "@/lib/analytics";
import { brl, chargerState, formatRelative, kwh, plural, STATE_LABEL, type ChargerState } from "@/lib/chargers";
import { prisma } from "@/lib/db";
import { chargePointScope, getAdminContext } from "@/lib/scope";
import { EmptyState } from "../../ui/empty-state";
import { ListFilters } from "../../ui/list-filters";
import { PageHeader } from "../../ui/page-header";
import { StatusBadge } from "../../ui/status-badge";

export const metadata = { title: "Carregadores" };

const connectorDot = { AVAILABLE: "bg-success", OCCUPIED: "bg-warning", FAULTED: "bg-destructive", UNAVAILABLE: "bg-[#9a9386]" } as const;
const connectorText = { AVAILABLE: "Livre", OCCUPIED: "Ocupado", FAULTED: "Falha", UNAVAILABLE: "Indisponível" } as const;

export default async function ChargersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const context = await getAdminContext();
  const { q = "", status = "" } = await searchParams;
  const term = q.trim().slice(0, 80);

  const [chargers, usage, discovered] = await Promise.all([
    prisma.chargePoint.findMany({
      where: {
        ...chargePointScope(context),
        ...(term
          ? { OR: [{ description: { contains: term, mode: "insensitive" } }, { chargeBoxId: { contains: term, mode: "insensitive" } }, { publicCode: { contains: term } }, { addressCity: { contains: term, mode: "insensitive" } }] }
          : {}),
      },
      omit: { pairingToken: true },
      include: { connectors: { orderBy: { connectorId: "asc" } }, company: { select: { name: true } }, pricingProfile: { select: { pricePerKwhCents: true } } },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    chargerRanking({ companyId: context.companyId }, 28, 500),
    context.isPlatform ? prisma.discoveredChargePoint.count() : Promise.resolve(0),
  ]);
  const energyById = new Map(usage.map((item) => [item.id, item.energyWh]));
  const rows = chargers
    .map((charger) => ({ charger, state: chargerState(charger) }))
    .filter(({ state }) => !status || state === status);
  const showCompany = context.isPlatform && !context.company;

  return (
    <>
      <PageHeader
        title="Carregadores"
        description="Cadastre equipamentos, acompanhe o status em tempo real e imprima o QR de cada estação."
        actions={
          <Button asChild>
            <Link href="/carregadores/novo"><Plus aria-hidden /> Novo carregador</Link>
          </Button>
        }
      />

      {discovered > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border bg-card p-4 text-sm">
          <Radar className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <p className="flex-1 leading-6">
            <strong className="font-semibold">{discovered} equipamento{discovered > 1 ? "s" : ""} conectou{discovered > 1 ? "ram" : ""} sem cadastro.</strong>{" "}
            Abra um carregador que está <em>aguardando conexão</em> e vincule o equipamento detectado, sem digitar ID.
          </p>
        </div>
      )}

      <ListFilters
        className="mb-4"
        fields={[
          { name: "q", label: "Buscar", type: "search", placeholder: "Nome, cidade, código ou ID" },
          { name: "status", label: "Status", type: "select", options: [{ value: "", label: "Todos" }, ...(Object.keys(STATE_LABEL) as ChargerState[]).map((value) => ({ value, label: STATE_LABEL[value] }))] },
        ]}
      />

      <div className="overflow-hidden rounded-xl border bg-card">
        {rows.length === 0 ? (
          chargers.length === 0 && !term ? (
            <EmptyState icon={Zap} title="Nenhum carregador cadastrado" action={<Button asChild><Link href="/carregadores/novo"><Plus aria-hidden /> Cadastrar o primeiro</Link></Button>}>
              Leva cerca de um minuto: você informa o nome e o local, cola um link no equipamento e ele se identifica sozinho.
            </EmptyState>
          ) : (
            <EmptyState icon={Zap} title="Nada encontrado">Ajuste a busca ou o filtro de status para ver outros carregadores.</EmptyState>
          )
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="pl-5">Estação</TableHead>
                {showCompany && <TableHead>Empresa</TableHead>}
                <TableHead>Local</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Conectores</TableHead>
                <TableHead>Último sinal</TableHead>
                <TableHead className="text-right">Tarifa</TableHead>
                <TableHead className="pr-5 text-right">kWh (28 d)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ charger, state }) => (
                <TableRow key={charger.id} className="relative">
                  <TableCell className="pl-5">
                    <Link href={`/carregadores/${charger.id}`} className="font-medium after:absolute after:inset-0 hover:underline focus-visible:outline-none">
                      {charger.description || charger.chargeBoxId}
                    </Link>
                    <span className="block font-mono text-xs text-muted-foreground">QR {charger.publicCode}</span>
                  </TableCell>
                  {showCompany && <TableCell className="text-muted-foreground">{charger.company.name}</TableCell>}
                  <TableCell className="text-muted-foreground">{[charger.addressCity, charger.addressState].filter(Boolean).join(", ") || "—"}</TableCell>
                  <TableCell><StatusBadge state={state} /></TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1" role="img" aria-label={charger.connectors.map((c) => `Conector ${c.connectorId}: ${connectorText[c.status]}`).join(", ")}>
                      {charger.connectors.map((connector) => (
                        <span key={connector.id} title={`Conector ${connector.connectorId}: ${connectorText[connector.status]}`} className={`size-2.5 rounded-full ${state === "OFFLINE" || state === "PENDING" ? "bg-[#cfc8ba]" : connectorDot[connector.status]}`} />
                      ))}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{charger.pairedAt ? formatRelative(charger.lastHeartbeatAt) : "—"}</TableCell>
                  <TableCell className="text-right">{charger.pricingProfile ? `${brl.format(charger.pricingProfile.pricePerKwhCents / 100)}/kWh` : "—"}</TableCell>
                  <TableCell className="pr-5 text-right">{kwh(energyById.get(charger.id) ?? 0)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{rows.length} de {plural(chargers.length, "carregador", "carregadores")}</p>
    </>
  );
}
