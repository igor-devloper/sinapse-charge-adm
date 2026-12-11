import { HeaderSkeleton, PanelSkeleton } from "../../../ui/skeletons";

export default function Loading() {
  return (
    <div role="status" aria-label="Carregando">
      <HeaderSkeleton withAction />
      <PanelSkeleton height={440} />
      <div className="mt-5">
        <PanelSkeleton height={180} />
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
