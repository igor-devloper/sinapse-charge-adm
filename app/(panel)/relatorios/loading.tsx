import { HeaderSkeleton, PanelSkeleton, StatStripSkeleton } from "../../ui/skeletons";

export default function Loading() {
  return (
    <div role="status" aria-label="Carregando">
      <HeaderSkeleton withAction={false} />
      <StatStripSkeleton />
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <PanelSkeleton height={240} />
        <PanelSkeleton height={240} />
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
