import { cn } from "@/lib/utils";
import { STATE_LABEL, type ChargerState } from "@/lib/chargers";

const styles: Record<ChargerState, { pill: string; dot: string }> = {
  AVAILABLE: { pill: "bg-success-soft text-success", dot: "bg-success" },
  IN_USE: { pill: "bg-warning-soft text-warning", dot: "bg-warning motion-safe:animate-pulse" },
  FAULTED: { pill: "bg-danger-soft text-destructive", dot: "bg-destructive" },
  OFFLINE: { pill: "bg-muted text-muted-foreground", dot: "bg-[#9a9386]" },
  PENDING: { pill: "bg-accent text-foreground ring-1 ring-inset ring-border", dot: "bg-brand motion-safe:animate-pulse" },
  DISABLED: { pill: "bg-muted text-muted-foreground", dot: "bg-transparent ring-1 ring-inset ring-[#9a9386]" },
};

export function StatusBadge({ state, className }: { state: ChargerState; className?: string }) {
  const style = styles[state];
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium", style.pill, className)}>
      <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden />
      {STATE_LABEL[state]}
    </span>
  );
}
