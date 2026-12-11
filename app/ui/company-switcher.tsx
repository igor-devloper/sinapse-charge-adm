"use client";

import { useTransition } from "react";
import { Check, ChevronsUpDown, Eye, X } from "lucide-react";
import { toast } from "sonner";

import { setCompanyScope } from "@/app/actions/scope";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type Option = { id: string; name: string; primaryColor: string };

export function CompanySwitcher({ companies, currentId }: { companies: Option[]; currentId: string | null }) {
  const [pending, startTransition] = useTransition();
  const current = companies.find((company) => company.id === currentId);

  function choose(id: string) {
    startTransition(async () => {
      const result = await setCompanyScope(id);
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={pending}
          className="flex w-full items-center gap-2.5 rounded-lg border border-sidebar-border bg-sidebar-accent px-3 py-2 text-left text-sm text-white outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
        >
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: current?.primaryColor ?? "#8e877d" }} aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-[#8e877d]">Visualizando</span>
            <span className="block truncate font-medium">{current?.name ?? "Todas as empresas"}</span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-[#8e877d]" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-64 overflow-y-auto">
        <DropdownMenuLabel>Navegar por empresa</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => choose("")}>
          <span className="flex-1">Todas as empresas</span>
          {!currentId && <Check className="size-4" aria-hidden />}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {companies.map((company) => (
          <DropdownMenuItem key={company.id} onSelect={() => choose(company.id)}>
            <span className="size-2.5 rounded-full" style={{ background: company.primaryColor }} aria-hidden />
            <span className="flex-1 truncate">{company.name}</span>
            {company.id === currentId && <Check className="size-4" aria-hidden />}
          </DropdownMenuItem>
        ))}
        {companies.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">Nenhuma empresa cadastrada.</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ScopeBanner({ companyName, brandColor }: { companyName: string; brandColor: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className={cn("flex items-start gap-3 border-b px-4 py-2 text-sm sm:items-center sm:px-5 lg:px-8")} style={{ borderColor: brandColor, background: `color-mix(in oklab, ${brandColor} 14%, white)` }}>
      <Eye className="mt-1 size-4 shrink-0 sm:mt-0" aria-hidden />
      <p className="min-w-0 flex-1 text-pretty">
        Você está vendo o painel de <strong className="font-semibold">{companyName}</strong> — tudo que aparece e é criado aqui pertence a essa empresa.
      </p>
      <Button variant="outline" size="sm" disabled={pending} onClick={() => startTransition(async () => void (await setCompanyScope("")))}>
        <X aria-hidden /> Ver todas
      </Button>
    </div>
  );
}
