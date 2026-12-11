"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { nativeSelectClass } from "./field";

export type FilterField =
  | { name: string; label: string; type: "search"; placeholder?: string }
  // defaultValue: o que a página aplica quando a URL não traz o parâmetro (o seletor mostra isso, não a 1ª opção).
  | { name: string; label: string; type: "select"; options: { value: string; label: string }[]; defaultValue?: string }
  | { name: string; label: string; type: "date" };

/**
 * Filtros guardados na URL: o servidor consulta já filtrado, o link é compartilhável
 * e o botão "voltar" funciona. Paginação (cursor/page) volta ao início ao filtrar.
 */
export function ListFilters({ fields, className }: { fields: FilterField[]; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(fields.filter((f) => f.type === "search").map((f) => [f.name, params.get(f.name) ?? ""])));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function apply(name: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("cursor");
    next.delete("page");
    startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  }

  const hasFilters = fields.some((field) => params.get(field.name));

  return (
    <div className={cn("flex flex-wrap items-end gap-3", className)} aria-busy={pending}>
      {fields.map((field) => (
        <div key={field.name} className={cn("space-y-1", field.type === "search" ? "min-w-[220px] flex-1 sm:max-w-xs" : "min-w-[150px]")}>
          <label htmlFor={`f-${field.name}`} className="text-xs font-medium text-muted-foreground">{field.label}</label>
          {field.type === "search" ? (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id={`f-${field.name}`}
                type="search"
                className="bg-card pl-8"
                placeholder={field.placeholder}
                value={text[field.name] ?? ""}
                onChange={(event) => {
                  const value = event.target.value;
                  setText((current) => ({ ...current, [field.name]: value }));
                  clearTimeout(timer.current);
                  timer.current = setTimeout(() => apply(field.name, value.trim()), 350);
                }}
              />
            </div>
          ) : field.type === "select" ? (
            <select
              id={`f-${field.name}`}
              className={nativeSelectClass}
              value={params.get(field.name) ?? field.defaultValue ?? ""}
              onChange={(event) => apply(field.name, event.target.value === field.defaultValue ? "" : event.target.value)}
            >
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          ) : (
            <Input id={`f-${field.name}`} type="date" className="bg-card" value={params.get(field.name) ?? ""} onChange={(event) => apply(field.name, event.target.value)} />
          )}
        </div>
      ))}
      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setText({});
            const next = new URLSearchParams(params.toString());
            [...fields.map((field) => field.name), "cursor", "page"].forEach((name) => next.delete(name));
            startTransition(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
          }}
        >
          <X aria-hidden /> Limpar
        </Button>
      )}
    </div>
  );
}
