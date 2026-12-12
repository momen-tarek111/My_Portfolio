import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export function TerminalCard({
  title = "zsh",
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "border-line bg-code shadow-2 overflow-hidden rounded-lg border",
        className,
      )}
    >
      <figcaption className="border-line flex items-center gap-3 border-b px-4 py-2.5">
        <span aria-hidden className="flex gap-1.5">
          <i className="bg-muted/40 h-2.5 w-2.5 rounded-full" />
          <i className="bg-muted/40 h-2.5 w-2.5 rounded-full" />
          <i className="bg-muted/40 h-2.5 w-2.5 rounded-full" />
        </span>
        <span className="text-muted font-mono text-xs">{title}</span>
      </figcaption>
      <div className="overflow-x-auto p-4 font-mono text-sm leading-7">{children}</div>
    </figure>
  );
}

export function TerminalLine({
  prompt = "$",
  children,
}: {
  prompt?: string;
  children: ReactNode;
}) {
  return (
    <div className="whitespace-pre">
      <span aria-hidden className="text-accent select-none">
        {prompt}{" "}
      </span>
      {children}
    </div>
  );
}

export function TerminalOutput({ children }: { children: ReactNode }) {
  return <div className="text-muted whitespace-pre">{children}</div>;
}
