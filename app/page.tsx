import Link from "next/link";
import { AppShell, Icon } from "./ui/app-shell";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function Home() {
  const user = await requireUser();
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const onlineSince = new Date(now.getTime() - 5 * 60 * 1000);
  const companyFilter = user.role === "COMPANY_ADMIN" ? { companyId: user.companyId! } : {};
  const transactionScope = user.role === "COMPANY_ADMIN" ? { connector: { chargePoint: { companyId: user.companyId! } } } : {};
  const [stationsData, todayAggregate, monthAggregate] = await Promise.all([
    prisma.chargePoint.findMany({ where: companyFilter, include: { connectors: true }, orderBy: { createdAt: "desc" } }),
    prisma.transaction.aggregate({ where: { ...transactionScope, startTimestamp: { gte: startOfDay } }, _count: { _all: true }, _sum: { energyWh: true } }),
    prisma.transaction.aggregate({ where: { ...transactionScope, startTimestamp: { gte: startOfMonth }, paymentStatus: "APPROVED" }, _sum: { incomeCents: true } }),
  ]);
  const stations = stationsData.map((station, index) => ({ name: station.description || station.chargeBoxId, city: [station.addressCity, station.addressState].filter(Boolean).join(", ") || "Local não informado", status: station.connectors.some(c => c.status === "OCCUPIED") ? "Em uso" : "Disponível", online: !!station.lastHeartbeatAt && station.lastHeartbeatAt >= onlineSince, x: `${20 + (index * 23) % 65}%`, y: `${25 + (index * 19) % 55}%` }));
  const onlineCount = stations.filter(station => station.online).length;
  const formatNumber = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
  const metrics = [
    { label: "Estações online", value: String(onlineCount), detail: `${stations.length - onlineCount} offline`, icon: "bolt" as const },
    { label: "Carregamentos hoje", value: String(todayAggregate._count._all), detail: "Transações iniciadas", icon: "chart" as const },
    { label: "Energia fornecida", value: formatNumber.format((todayAggregate._sum.energyWh || 0) / 1000), suffix: "kWh", detail: "Hoje", icon: "energy" as const },
    { label: "Receita do mês", value: new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((monthAggregate._sum.incomeCents || 0) / 100), detail: "Transações aprovadas", icon: "wallet" as const },
  ];
  const availability = stations.length ? (onlineCount / stations.length) * 100 : 0;

  return (
    <AppShell active="Visão geral" user={user}>
      <div className="mx-auto max-w-[1480px] p-5 sm:p-7 lg:p-9">
        <header className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-sm font-semibold text-cyan-700">{new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(now)}</p>
            <h1 className="font-display text-3xl font-bold tracking-[-0.04em] text-slate-950 sm:text-4xl">Bom dia, {user.name.split(" ")[0]}!</h1>
            <p className="mt-2 text-sm text-slate-500">Acompanhe em tempo real a operação da sua rede de recarga.</p>
          </div>
          <Link href="/carregadores" className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-900/10 transition hover:bg-cyan-700">
            <Icon name="plus" className="size-4" /> Novo carregador
          </Link>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <article key={metric.label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,.04)]">
              <div className="mb-5 flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-cyan-50 text-cyan-700"><Icon name={metric.icon} className="size-5" /></span>
                <Icon name="arrowUpRight" className="size-4 text-slate-300" />
              </div>
              <p className="text-sm font-medium text-slate-500">{metric.label}</p>
              <p className="mt-1 font-display text-[27px] font-bold tracking-tight text-slate-950">{metric.value} {metric.suffix && <span className="text-sm font-semibold text-slate-400">{metric.suffix}</span>}</p>
              <p className="mt-2 text-xs font-semibold text-emerald-600">{metric.detail}</p>
            </article>
          ))}
        </section>

        <section className="mt-5 grid gap-5 xl:grid-cols-[1.65fr_1fr]">
          <article className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_12px_40px_rgba(15,23,42,.04)]">
            <div className="flex items-center justify-between p-5 sm:p-6">
              <div><h2 className="font-display text-lg font-bold text-slate-950">Mapa de estações</h2><p className="mt-1 text-xs text-slate-500">Visualize toda a rede em tempo real</p></div>
              <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">Todas as estações</button>
            </div>
            <div className="relative min-h-[390px] overflow-hidden bg-[#dce9e8]">
              <div className="absolute inset-0 opacity-70 [background-image:linear-gradient(32deg,transparent_45%,white_46%,white_48%,transparent_49%),linear-gradient(112deg,transparent_46%,#b8d5d2_47%,#b8d5d2_49%,transparent_50%)] [background-size:110px_90px,150px_130px]" />
              <div className="absolute -left-16 top-1/3 h-24 w-[130%] rotate-[-7deg] border-y-[10px] border-white/90 bg-slate-300/50" />
              <div className="absolute left-[15%] top-[-10%] h-[120%] w-8 rotate-[24deg] bg-cyan-200/60" />
              {stations.slice(0, 8).map((station) => (
                <div key={station.name} className="group absolute -translate-x-1/2 -translate-y-1/2" style={{ left: station.x, top: station.y }}>
                  <span className="relative grid size-10 place-items-center rounded-full border-4 border-white bg-cyan-600 text-white shadow-lg"><Icon name="bolt" className="size-4" /><span className="absolute inset-0 -z-10 animate-ping rounded-full bg-cyan-500/30" /></span>
                  <div className="pointer-events-none absolute left-1/2 top-12 z-10 hidden w-44 -translate-x-1/2 rounded-xl bg-slate-950 p-3 text-white shadow-xl group-hover:block"><p className="text-xs font-bold">{station.name}</p><p className="mt-1 text-[10px] text-slate-400">{station.city}</p></div>
                </div>
              ))}
              <div className="absolute bottom-4 left-4 flex gap-3 rounded-xl bg-white/95 px-4 py-3 text-[11px] font-semibold text-slate-600 shadow-lg"><span><i className="mr-1 inline-block size-2 rounded-full bg-emerald-500" /> Disponível</span><span><i className="mr-1 inline-block size-2 rounded-full bg-amber-400" /> Em uso</span></div>
            </div>
          </article>

          <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,.04)] sm:p-6">
            <div className="flex items-center justify-between"><div><h2 className="font-display text-lg font-bold text-slate-950">Estações recentes</h2><p className="mt-1 text-xs text-slate-500">Status dos principais pontos</p></div><Link href="/carregadores" className="text-xs font-bold text-cyan-700">Ver todas</Link></div>
            <div className="mt-5 divide-y divide-slate-100">
              {stations.slice(0, 4).map((station) => <div key={station.name} className="flex items-center gap-3 py-4 first:pt-1"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600"><Icon name="station" className="size-5" /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-slate-800">{station.name}</p><p className="mt-0.5 truncate text-xs text-slate-400">{station.city}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${station.status === "Em uso" ? "bg-amber-50 text-amber-700" : station.online ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{station.online ? station.status : "Offline"}</span></div>)}
            </div>
            <div className="mt-4 rounded-xl bg-slate-950 p-4 text-white"><div className="flex items-center justify-between"><p className="text-xs font-semibold text-slate-400">Disponibilidade da rede</p><span className="text-xs font-bold text-cyan-300">{formatNumber.format(availability)}%</span></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan-400" style={{ width: `${availability}%` }} /></div></div>
          </article>
        </section>
      </div>
    </AppShell>
  );
}
