type Point = { label: string; value: number; tooltip: string };

/**
 * Barras em CSS (sem biblioteca): leve, responsivo e legível por leitor de tela.
 * `data-numeric` liga os números tabulares.
 */
export function BarChart({ data, ariaLabel, formatMax, height = 168 }: { data: Point[]; ariaLabel: string; formatMax: (value: number) => string; height?: number }) {
  const max = Math.max(...data.map((point) => point.value), 0);
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));
  return (
    <figure data-numeric className="w-full">
      <div className="flex items-stretch gap-2" style={{ height }}>
        <div className="flex w-14 shrink-0 flex-col justify-between pb-0.5 text-right text-[11px] text-muted-foreground">
          <span>{formatMax(max)}</span>
          <span>{formatMax(max / 2)}</span>
          <span>0</span>
        </div>
        <div role="img" aria-label={ariaLabel} className="relative flex flex-1 items-end gap-[3px] border-b border-l pl-1">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-border" />
          {data.map((point, index) => (
            <div key={`${point.label}-${index}`} title={point.tooltip} className="group relative flex h-full flex-1 items-end">
              <div
                className="w-full rounded-t-[3px] bg-brand transition-opacity group-hover:opacity-80"
                style={{ height: `${max > 0 ? Math.max((point.value / max) * 100, point.value > 0 ? 2 : 0) : 0}%`, minHeight: point.value > 0 ? 2 : 0 }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="ml-16 mt-1.5 flex gap-[3px] pl-1 text-[11px] text-muted-foreground" aria-hidden>
        {data.map((point, index) => (
          <span key={`${point.label}-${index}`} className="min-w-0 flex-1 overflow-visible whitespace-nowrap text-center">
            {index % labelEvery === 0 ? point.label : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}
