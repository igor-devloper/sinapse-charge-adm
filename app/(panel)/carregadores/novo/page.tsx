import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { getAdminContext } from "@/lib/scope";
import { PageHeader } from "../../../ui/page-header";
import { NewChargerForm } from "./new-charger-form";

export const metadata = { title: "Novo carregador" };

export default async function NewChargerPage() {
  const context = await getAdminContext();
  const choosable = context.isPlatform && !context.company;
  return (
    <>
      <PageHeader
        back={<Link href="/carregadores" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" aria-hidden /> Carregadores</Link>}
        title="Novo carregador"
        description="Você não precisa saber o ID do equipamento: depois de salvar, cole um link no carregador e ele se identifica sozinho."
      />
      <NewChargerForm
        companies={choosable ? context.companies.map(({ id, name }) => ({ id, name })) : []}
        lockedCompany={context.company ? { id: context.company.id, name: context.company.name } : null}
      />
    </>
  );
}
