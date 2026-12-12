import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type ContainerProps = {
  as?: ElementType;
  width?: "page" | "prose";
  className?: string;
  children: ReactNode;
};

export function Container({
  as: Tag = "div",
  width = "page",
  className,
  children,
}: ContainerProps) {
  return (
    <Tag
      className={cn(
        "mx-auto w-full px-5 sm:px-8",
        width === "page" ? "max-w-page" : "max-w-prose",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
