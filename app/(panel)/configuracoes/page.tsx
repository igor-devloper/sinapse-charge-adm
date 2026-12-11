import Link from "next/link";
import { redirect } from "next/navigation";

import { publicBaseUrl } from "@/lib/codes";
import { getAdminContext } from "@/lib/scope";
import { BrandingForm } from "../../ui/branding-form";
import { CopyButton } from "../../ui/copy-button";
import { PageHeader, Section } from "../../ui/page-header";

export const metadata = { title: "Marca e app" };

export default async function SettingsPage() {
  const context = await getAdminContext();
  const company = context.company;

  if (!company) {
    // Admin da plataforma sem empresa escolhida: não há "uma marca" para editar aqui.
    return (
      <>
        <PageHeader title="Marca e app" description="A identidade visual é definida por empresa." />
        <Section>
          <div className="p-6 text-sm leading-6">
            <p>Escolha uma empresa no seletor da barra lateral para editar a marca dela, ou gerencie todas em <Link href="/empresas" className="font-medium underline underline-offset-4">Empresas</Link>.</p>
          </div>
        </Section>
      </>
    );
  }
  if (context.isPlatform) redirect(`/empresas/${company.id}`);

  const endpoint = `${publicBaseUrl()}/api/public/branding/${company.slug}`;
  return (
    <>
      <PageHeader title="Marca e app" description="Como sua empresa aparece para os motoristas: no aplicativo, nas páginas do QR code e neste painel." />
      <Section title="Identidade visual">
        <BrandingForm companyId={company.id} canEditLegal={false} initial={{ name: company.name, slug: company.slug, brandName: company.brandName ?? "", logoUrl: company.logoUrl ?? "", primaryColor: company.primaryColor, appUrl: company.appUrl ?? "", isActive: company.isActive }} />
      </Section>
      <Section title="Dados do aplicativo" description="Informe ao time que publica o app da sua empresa." className="mt-5">
        <dl className="space-y-4 p-5 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Identificador da empresa</dt>
            <dd className="mt-1 flex items-center gap-2"><code className="rounded-md bg-muted px-2 py-1 font-mono text-[13px]">{company.slug}</code><CopyButton value={company.slug} /></dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Endereço da marca</dt>
            <dd className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center"><code className="min-w-0 break-all rounded-md bg-muted px-2 py-1 font-mono text-[13px]">{endpoint}</code><CopyButton value={endpoint} /></dd>
          </div>
        </dl>
      </Section>
    </>
  );
}
