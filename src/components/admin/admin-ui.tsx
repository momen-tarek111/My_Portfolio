import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted mt-2 max-w-prose">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function DbRequired() {
  return (
    <div role="alert" className="border-line bg-bg-2 max-w-2xl rounded-lg border p-6">
      <h2 className="font-medium">Connect a database to manage content</h2>
      <p className="text-muted mt-2 text-sm">
        The site is running on built-in seed data, which is read-only. Set{" "}
        <code className="font-mono">MONGODB_URI</code> in{" "}
        <code className="font-mono">.env.local</code>, run{" "}
        <code className="font-mono">npm run seed</code>, then restart the server.
      </p>
    </div>
  );
}

const banners: Record<string, { text: string; error?: boolean }> = {
  created: { text: "Created. The public site is updated." },
  deleted: { text: "Deleted. The public site is updated." },
  renamed: { text: "Category renamed." },
  "rename-conflict": {
    text: "That category already has a skill with the same name. Nothing was changed.",
    error: true,
  },
  error: { text: "Something went wrong. Nothing was changed.", error: true },
};

export function SavedBanner({ code }: { code?: string }) {
  const b = code ? banners[code] : undefined;
  if (!b) return null;
  return (
    <p
      role="status"
      className={`mb-6 rounded-md border px-4 py-3 text-sm ${b.error ? "border-red-500/50 text-red-500" : "border-accent/40 text-accent"}`}
    >
      {b.text}
    </p>
  );
}

export const AddButton = ({ href, children }: { href: string; children: ReactNode }) => (
  <Button href={href}>{children}</Button>
);
