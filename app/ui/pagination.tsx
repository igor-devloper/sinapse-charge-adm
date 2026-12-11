import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

export function Pagination({ page, pageSize, total, params }: { page: number; pageSize: number; total: number; params: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (target: number) => {
    const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => !!entry[1]));
    if (target > 1) query.set("page", String(target));
    return query.size ? `?${query}` : "?";
  };
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-sm text-muted-foreground" data-numeric>
      <span>{from}–{to} de {total}</span>
      <div className="flex items-center gap-1">
        <Button asChild variant="outline" size="sm" disabled={page <= 1}>
          {page <= 1 ? <span aria-disabled><ChevronLeft aria-hidden /> Anterior</span> : <Link href={href(page - 1)} scroll={false}><ChevronLeft aria-hidden /> Anterior</Link>}
        </Button>
        <Button asChild variant="outline" size="sm" disabled={page >= pages}>
          {page >= pages ? <span aria-disabled>Próxima <ChevronRight aria-hidden /></span> : <Link href={href(page + 1)} scroll={false}>Próxima <ChevronRight aria-hidden /></Link>}
        </Button>
      </div>
    </div>
  );
}
