import type { Availability } from "@/lib/availability";
import { cn } from "@/lib/utils/cn";

/**
 * The public availability indicator. The dot is decorative; the meaning is in the text, so it works without colour.
 * `compact` is the header size (single line, truncates), `dot` is dot-only; the default is the larger inline badge.
 */
export function AvailabilityBadge({
  availability,
  compact = false,
  dot = false,
  className,
}: {
  availability: Pick<Availability, "label" | "tone"> | null;
  compact?: boolean;
  /** Just the coloured dot (tight spaces). The text stays available to assistive tech and as a tooltip. */
  dot?: boolean;
  className?: string;
}) {
  if (!availability) return null;
  if (dot)
    return (
      <span
        data-availability
        role="img"
        aria-label={`Status: ${availability.label}`}
        title={availability.label}
        className={cn(
          "inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-current",
          availability.tone === "open" ? "text-accent" : "text-accent-2",
          className,
        )}
      />
    );
  return (
    <span
      data-availability
      className={cn(
        "inline-flex max-w-full items-center gap-2 rounded-full border font-mono",
        compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
        availability.tone === "open"
          ? "text-accent border-accent/40"
          : "text-accent-2 border-accent-2/40",
        className,
      )}
    >
      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-current" />
      <span className="sr-only">Status: </span>
      <span className="truncate">{availability.label}</span>
    </span>
  );
}
