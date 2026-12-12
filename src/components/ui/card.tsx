import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export function Card({
  as: Tag = "div",
  interactive,
  className,
  children,
}: {
  as?: ElementType;
  interactive?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "border-line bg-bg-2 shadow-1 rounded-lg border p-6",
        interactive && "hover:border-accent transition-colors",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
