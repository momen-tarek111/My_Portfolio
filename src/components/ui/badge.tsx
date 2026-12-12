import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export function Badge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "border-line bg-bg-2 text-muted inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-xs",
        className,
      )}
    >
      {children}
    </span>
  );
}

const statusStyles = {
  live: "text-accent border-accent/40",
  building: "text-accent-2 border-accent-2/40",
  archived: "text-muted border-line",
} as const;
const statusLabel = {
  live: "Live",
  building: "In progress",
  archived: "Archived",
} as const;

export function StatusBadge({ status }: { status: keyof typeof statusStyles }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs",
        statusStyles[status],
      )}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {statusLabel[status]}
    </span>
  );
}
