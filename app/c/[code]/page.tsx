import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin, Smartphone } from "lucide-react";

import { brandFromCompany, safeHttpUrl } from "@/lib/branding";
import { brl, chargerState, STATE_LABEL } from "@/lib/chargers";
import { prisma } from "@/lib/db";
import { StatusBadge } from "../../ui/status-badge";
import { BrandMark } from "../../ui/panel-shell";
import { CopyButton } from "../../ui/copy-button";

export const metadata: Metadata = { title: "Estação de recarga", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const connectorLabel = { AVAILABLE: "Livre", OCCUPIED: "Em uso", FAULTED: "Com falha", UNAVAILABLE: "Indisponível" } as const;
const connectorDot = { AVAILABLE: "bg-success", OCCUPIED: "bg-warning", FAULTED: "bg-destructive", UNAVAILABLE: "bg-[#9a9386]" } as const;

// Página aberta ao escanear o QR. Pública, de propósito: não expõe ID OCPP nem token.
export default async function StationPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^\d{6}$/.test(code)) notFound();

  const charger = await prisma.chargePoint.findUnique({
    where: { publicCode: code },
    select: {
      description: true,
      publicCode: true,
      addressStreet: true,
      addressCity: true,
      addressState: true,
      pairedAt: true,
      lastHeartbeatAt: true,
      isActive: true,
      isRegistered: true,
      connectors: { select: { connectorId: true, type: true, status: true }, orderBy: { connectorId: "asc" } },
      pricingProfile: { select: { pricePerKwhCents: true } },
      company: { select: { name: true, slug: true, brandName: true, logoUrl: true, primaryColor: true, appUrl: true, isActive: true } },
    },
  });
  if (!charger || !charger.isActive || !charger.isRegistered || !charger.company.isActive) notFound();

  const brand = brandFromCompany(charger.company);
  const state = chargerState(charger);
  const appUrl = safeHttpUrl(brand.appUrl);
  const style = { "--brand": brand.color, "--brand-foreground": brand.onColor } as CSSProperties;
  const address = [charger.addressStreet, [charger.addressCity, charger.addressState].filter(Boolean).join(" - ")].filter(Boolean).join(", ");
  const bookable = state === "AVAILABLE" || state === "IN_USE";

  return (
    <main style={style} className="min-h-dvh bg-background px-4 py-8">
      <div className="mx-auto w-full max-w-md">
        <div className="flex items-center gap-3">
          <BrandMark name={brand.name} logoUrl={brand.logoUrl} size={44} />
          <span className="font-display text-lg font-bold">{brand.name}</span>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border bg-card">
          <div className="space-y-3 p-5">
            <StatusBadge state={state} />
            <h1 className="font-display text-2xl font-bold leading-tight text-balance">{charger.description}</h1>
            {address && (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden /> {address}
              </p>
            )}
          </div>

          <ul className="divide-y border-t">
            {charger.connectors.map((connector) => {
              const unreachable = state === "OFFLINE" || state === "PENDING";
              return (
                <li key={connector.connectorId} className="flex items-center gap-3 px-5 py-3.5">
                  <span className={`size-2.5 rounded-full ${unreachable ? "bg-[#cfc8ba]" : connectorDot[connector.status]}`} aria-hidden />
                  <span className="flex-1 text-sm font-medium">Conector {connector.connectorId} <span className="font-normal text-muted-foreground">· {connector.type}</span></span>
                  <span className="text-sm text-muted-foreground">{unreachable ? STATE_LABEL[state] : connectorLabel[connector.status]}</span>
                </li>
              );
            })}
          </ul>

          {charger.pricingProfile && (
            <div className="flex items-baseline justify-between border-t bg-muted/50 px-5 py-4" data-numeric>
              <span className="text-sm text-muted-foreground">Preço</span>
              <span className="font-display text-xl font-semibold">{brl.format(charger.pricingProfile.pricePerKwhCents / 100)} <span className="text-sm font-normal text-muted-foreground">por kWh</span></span>
            </div>
          )}
        </div>

        <div className="mt-5 space-y-3">
          {appUrl ? (
            <a href={appUrl} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-base font-semibold text-brand-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2">
              <Smartphone className="size-5" aria-hidden /> Abrir no aplicativo
            </a>
          ) : (
            <p className="rounded-xl bg-card p-4 text-sm leading-6 text-muted-foreground ring-1 ring-border">
              Para iniciar a recarga, abra o aplicativo <strong className="text-foreground">{brand.name}</strong> e informe o código desta estação.
            </p>
          )}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-card px-4 py-3 ring-1 ring-border">
            <div>
              <p className="text-xs text-muted-foreground">Código da estação</p>
              <p data-numeric className="font-display text-2xl font-bold tracking-[0.14em]">{charger.publicCode}</p>
            </div>
            <CopyButton value={charger.publicCode} />
          </div>
          {!bookable && <p className="text-center text-sm text-muted-foreground">Esta estação está sem comunicação no momento. Tente outra estação ou aguarde alguns minutos.</p>}
        </div>
      </div>
    </main>
  );
}
