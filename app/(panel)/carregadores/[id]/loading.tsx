import { HeaderSkeleton, PanelSkeleton } from "../../../ui/skeletons";

export default function Loading() {
  return (
    <div role="status" aria-label="Carregando">
      <HeaderSkeleton withAction />
      <div className="mb-5 flex gap-4 border-b pb-3">{Array.from({ length: 5 }, (_, i) => <div key={i} className="h-4 w-20 animate-pulse rounded bg-muted" />)}</div>
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <PanelSkeleton height={320} />
        <PanelSkeleton height={320} />
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
