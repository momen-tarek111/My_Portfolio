"use client";

import { useEffect } from "react";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";

/** Public error boundary: friendly, no stack trace or internals, with a way forward. */
export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[site] page error", error.digest ?? error.name);
  }, [error]);
  return (
    <Container width="prose" className="py-24">
      <div role="alert">
        <p className="text-muted font-mono text-sm">Something went wrong</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          This page couldn&apos;t load
        </h1>
        <p className="text-muted mt-3">
          It&apos;s probably temporary. You can try again, or head back to the home page.
        </p>
        {error.digest && (
          <p className="text-muted mt-3 font-mono text-xs">Reference: {error.digest}</p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={reset}>Try again</Button>
          <Button href="/" variant="secondary">
            Back to home
          </Button>
        </div>
      </div>
    </Container>
  );
}
