import Link from "next/link";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppShell, Icon } from "../ui/app-shell";
import { ChargerRegistration } from "./charger-registration";
import { PricingEditor } from "./pricing-editor";

const ONLINE_WINDOW_MS = 5 * 60 * 1000;

// "Preparing" não garante cabo plugado: também ocorre após um comando remoto.
const OCPP_STATUS_LABELS: Record<string, string> = {
  Available: "Livre",
  Preparing: "Preparando",
  Charging: "Carregando",
  SuspendedEV: "Pausado pelo veículo",
  SuspendedEVSE: "Pausado pelo carregador",
  Finishing: "Finalizando",
  Reserved: "Reservado",
  Unavailable: "Indisponível",
  Faulted: "Com falha",
};

export default async function ChargersPage() {
  const user = await requireUser();
  if (user.role === "DRIVER") redirect("/");

  const chargers = await prisma.chargePoint.findMany({
    where:
      user.role === "COMPANY_ADMIN"
        ? { companyId: user.companyId! }
        : undefined,
    include: {
      connectors: true,
      company: { select: { name: true } },
      pricingProfile: true,
    },
    orderBy: { createdAt: "desc" },
  });
  const companies =
    user.role === "PLATFORM_ADMIN"
      ? await prisma.company.findMany({
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : [];

  return (
    <AppShell active="Carregadores" user={user}>
      <main className="mx-auto max-w-[1480px] p-5 sm:p-8">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold text-cyan-700">Rede de recarga</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-[-.04em] text-slate-950">
              Carregadores
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Cadastre e acompanhe os equipamentos conectados à plataforma.
            </p>
          </div>
          <ChargerRegistration companies={companies} />
        </header>
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white shadow-[0_12px_40px_rgba(15,23,42,.04)]">
          <div className="grid grid-cols-[1.4fr_1fr_.7fr] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:grid-cols-[1.4fr_1fr_1fr_.7fr_.7fr]">
            <span>Estação</span>
            <span>Local</span>
            <span className="hidden sm:block">Identificador</span>
            <span>Status</span>
            <span className="hidden sm:block">Tarifa</span>
          </div>
          {chargers.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-slate-500">
              Nenhum carregador cadastrado.
            </p>
          ) : (
            chargers.map((charger) => {
              const online =
                !!charger.lastHeartbeatAt &&
                Date.now() - charger.lastHeartbeatAt.getTime() <=
                  ONLINE_WINDOW_MS;
              return (
                <div
                  key={charger.id}
                  className="grid grid-cols-[1.4fr_1fr_.7fr] items-center gap-4 border-b border-slate-100 px-5 py-5 last:border-0 sm:grid-cols-[1.4fr_1fr_1fr_.7fr_.7fr]"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-lg bg-cyan-50 text-cyan-700">
                      <Icon name="station" className="size-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-slate-800">
                        {charger.description || charger.chargeBoxId}
                      </span>
                      {user.role === "PLATFORM_ADMIN" && (
                        <span className="text-[11px] text-slate-400">
                          {charger.company.name}
                        </span>
                      )}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {[charger.addressCity, charger.addressState]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </span>
                  <span className="hidden font-mono text-xs text-slate-500 sm:block">
                    {charger.chargeBoxId}
                  </span>
                  <div>
                  <span
                    className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-bold ${online ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${online ? "bg-emerald-500 motion-safe:animate-pulse" : "bg-slate-400"}`}
                    />
                    {online ? "Online" : "Offline"}
                  </span>
                  {online &&
                    charger.connectors.map(
                      ({ id, connectorId, ocppStatus }) =>
                        ocppStatus && (
                          <span
                            key={id}
                            className="mt-1 block text-[10px] text-slate-500"
                          >
                            Conector {connectorId}:{" "}
                            {OCPP_STATUS_LABELS[ocppStatus] ?? ocppStatus}
                          </span>
                        ),
                    )}
                  </div>
                  <PricingEditor
                    chargeBoxId={charger.chargeBoxId}
                    pricePerKwhCents={charger.pricingProfile?.pricePerKwhCents}
                    costPerKwhCents={charger.pricingProfile?.costPerKwhCents}
                  />
                </div>
              );
            })
          )}
        </section>
        <Link
          href="/"
          className="mt-6 inline-block text-xs font-bold text-cyan-700"
        >
          ← Voltar à visão geral
        </Link>
      </main>
    </AppShell>
  );
}
