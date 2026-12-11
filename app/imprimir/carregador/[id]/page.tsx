import type { CSSProperties } from "react";
import { notFound } from "next/navigation";

import { prisma } from "@/lib/db";
import { brandFromCompany } from "@/lib/branding";
import { qrSvg, stationUrl } from "@/lib/qr";
import { getAdminContext } from "@/lib/scope";
import { BrandMark } from "../../../ui/panel-shell";
import { PrintButton } from "./print-button";

export const metadata = { title: "Etiqueta do carregador", robots: { index: false } };

// Fora do (panel): folha limpa para imprimir. O acesso continua checado por empresa.
export default async function PrintLabelPage({ params }: { params: Promise<{ id: string }> }) {
  const context = await getAdminContext();
  const { id } = await params;
  const charger = await prisma.chargePoint.findUnique({
    where: { id },
    select: {
      description: true,
      publicCode: true,
      companyId: true,
      addressCity: true,
      addressState: true,
      company: { select: { name: true, slug: true, brandName: true, logoUrl: true, primaryColor: true, appUrl: true } },
    },
  });
  if (!charger || (!context.isPlatform && charger.companyId !== context.companyId)) notFound();

  const brand = brandFromCompany(charger.company);
  const url = await stationUrl(charger.publicCode);
  const svg = await qrSvg(url);
  const style = { "--brand": brand.color, "--brand-foreground": brand.onColor } as CSSProperties;

  return (
    <main style={style} className="min-h-dvh bg-muted p-6 print:bg-white print:p-0">
      <div className="mx-auto mb-5 flex max-w-[210mm] items-center justify-between print:hidden">
        <p className="text-sm text-muted-foreground">Prévia em tamanho A4. Cole a etiqueta ao lado do equipamento depois de configurar.</p>
        <PrintButton />
      </div>
      <section className="mx-auto flex aspect-[210/297] w-full max-w-[210mm] flex-col items-center bg-white px-[14mm] py-[16mm] text-center text-[#2b2926] shadow-sm print:max-w-none print:shadow-none">
        <div className="flex items-center gap-3">
          <BrandMark name={brand.name} logoUrl={brand.logoUrl} size={56} />
          <span className="font-display text-3xl font-bold">{brand.name}</span>
        </div>
        <h1 className="mt-[14mm] font-display text-[44px] font-bold leading-tight text-balance">Recarregue seu veículo elétrico</h1>
        <p className="mt-3 text-xl text-[#6b655b]">Aponte a câmera do celular para o QR code</p>
        <div className="mt-[10mm] rounded-3xl border-[6px] p-5" style={{ borderColor: brand.color }}>
          <div className="size-[92mm] [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label={`QR code do carregador ${charger.publicCode}`} />
        </div>
        <p className="mt-[8mm] text-lg text-[#6b655b]">Ou digite o código da estação no aplicativo</p>
        <p data-numeric className="mt-1 font-display text-6xl font-bold tracking-[0.18em]">{charger.publicCode}</p>
        <div className="mt-auto w-full border-t pt-5 text-lg">
          <p className="font-semibold">{charger.description}</p>
          {(charger.addressCity || charger.addressState) && <p className="text-[#6b655b]">{[charger.addressCity, charger.addressState].filter(Boolean).join(" · ")}</p>}
        </div>
      </section>
    </main>
  );
}
