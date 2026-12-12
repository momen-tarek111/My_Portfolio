import type { ReactNode } from "react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="border-line flex flex-col items-center rounded-lg border border-dashed px-6 py-12 text-center">
      <p className="text-lg font-medium">{title}</p>
      {description && <p className="text-muted mt-2 max-w-sm">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
