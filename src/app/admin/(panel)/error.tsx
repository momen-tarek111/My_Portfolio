"use client";

import { Button } from "@/components/ui/button";

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="max-w-xl">
      <h1 className="text-xl font-semibold">Couldn&apos;t load this page</h1>
      <p className="text-muted mt-2">
        The database may be unreachable. Your content hasn&apos;t been changed.
      </p>
      <div className="mt-6">
        <Button onClick={reset}>Try again</Button>
      </div>
    </div>
  );
}
