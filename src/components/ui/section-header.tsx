import type { ReactNode } from "react";
import { TextReveal } from "@/components/motion/text-reveal";
import { cn } from "@/lib/utils/cn";

export function SectionHeader({
  id,
  title,
  description,
  action,
  className,
}: {
  id?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="max-w-prose">
        <h2 id={id} className="text-2xl font-semibold tracking-tight">
          <TextReveal text={title} />
        </h2>
        {description && <p className="text-muted mt-2">{description}</p>}
      </div>
      {action}
    </div>
  );
}
