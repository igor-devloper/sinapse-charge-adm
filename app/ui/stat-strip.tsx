import type { ReactNode } from "react";

export type Stat = { label: string; value: ReactNode; hint?: ReactNode };

/** Métricas lado a lado numa só superfície, separadas por linhas (sem um card por número). */
export function StatStrip({ stats }: { stats: Stat[] }) {
  return (
    <dl data-numeric className="grid grid-cols-2 overflow-hidden rounded-xl border bg-card lg:grid-cols-4">
      {stats.map((stat, index) => (
        <div key={stat.label} className={`border-b p-5 lg:border-b-0 ${index % 2 === 0 ? "border-r" : ""} ${index < 3 ? "lg:border-r" : "lg:border-r-0"} ${index >= stats.length - 2 ? "max-lg:border-b-0" : ""}`}>
          <dt className="text-sm text-muted-foreground">{stat.label}</dt>
          <dd className="mt-1.5 font-display text-2xl font-semibold tracking-tight">{stat.value}</dd>
          {stat.hint && <p className="mt-1 text-xs text-muted-foreground">{stat.hint}</p>}
        </div>
      ))}
    </dl>
  );
}
