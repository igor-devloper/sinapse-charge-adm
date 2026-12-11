import { HeaderSkeleton, PanelSkeleton, StatStripSkeleton } from "../ui/skeletons";

// Esqueleto genérico das telas do painel: a sidebar já está na tela, só o conteúdo carrega.
export default function Loading() {
  return (
    <div role="status" aria-label="Carregando">
      <HeaderSkeleton />
      <StatStripSkeleton />
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <PanelSkeleton height={300} />
        <PanelSkeleton height={300} />
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
