import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { prisma } from "@/lib/db";
import { plural } from "@/lib/chargers";
import { publicBaseUrl } from "@/lib/codes";
import { requirePlatformContext } from "@/lib/scope";
import { BrandingForm } from "../../../ui/branding-form";
import { CopyButton } from "../../../ui/copy-button";
import { PageHeader, Section } from "../../../ui/page-header";
import { ViewAsButton } from "./view-as-button";

export const metadata = { title: "Empresa" };

export default async function CompanyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const context = await requirePlatformContext();
  const { id } = await params;
  // Dentro de uma empresa só existe a página dela; para outra, é preciso voltar a "Todas as empresas".
  if (context.company && context.company.id !== id) redirect(`/empresas/${context.company.id}`);
  const company = await prisma.company.findUnique({ where: { id }, include: { _count: { select: { chargePoints: true, users: true } } } });
  if (!company) notFound();

  const endpoint = `${publicBaseUrl()}/api/public/branding/${company.slug}`;

  return (
    <>
      <PageHeader
        back={<Link href="/empresas" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Empresas</Link>}
        title={company.brandName || company.name}
        description={`${plural(company._count.chargePoints, "carregador", "carregadores")} · ${plural(company._count.users, "usuário", "usuários")}`}
        actions={context.company?.id === company.id ? null : <ViewAsButton companyId={company.id} />}
      />
      <Section title="Identidade visual" description="Aplicada ao painel desta empresa, à página do QR e ao aplicativo dos motoristas.">
        <BrandingForm
          companyId={company.id}
          canEditLegal
          initial={{ name: company.name, slug: company.slug, brandName: company.brandName ?? "", logoUrl: company.logoUrl ?? "", primaryColor: company.primaryColor, appUrl: company.appUrl ?? "", isActive: company.isActive }}
        />
      </Section>
      <Section title="Integração com o aplicativo" description="O app dessa empresa usa estes dados para se vestir com a marca e vincular os motoristas a ela." className="mt-5">
        <dl className="space-y-4 p-5 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Identificador (companySlug no cadastro do motorista)</dt>
            <dd className="mt-1 flex items-center gap-2"><code className="rounded-md bg-muted px-2 py-1 font-mono text-[13px]">{company.slug}</code><CopyButton value={company.slug} /></dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Marca do app (GET, sem login)</dt>
            <dd className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center"><code className="min-w-0 break-all rounded-md bg-muted px-2 py-1 font-mono text-[13px]">{endpoint}</code><CopyButton value={endpoint} /></dd>
          </div>
        </dl>
      </Section>
    </>
  );
}
