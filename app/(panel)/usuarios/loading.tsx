import { HeaderSkeleton, TableSkeleton } from "../../ui/skeletons";

export default function Loading() {
  return (
    <div role="status" aria-label="Carregando">
      <HeaderSkeleton />
      <TableSkeleton rows={9} columns={6} />
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
