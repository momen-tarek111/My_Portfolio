import { cn } from "@/lib/utils/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "bg-line/60 animate-pulse rounded-md motion-reduce:animate-none",
        className,
      )}
    />
  );
}
