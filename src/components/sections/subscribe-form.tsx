"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type Result = { ok: boolean; error?: string; errors?: { email?: string } };

/** Email + button. Works without JavaScript too (plain form post, answered by /subscribe/result). */
export function SubscribeForm({ buttonLabel }: { buttonLabel: string }) {
  const id = useId();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const doneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sent) doneRef.current?.focus(); // move keyboard and screen-reader focus to the confirmation
  }, [sent]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fd.get("email"), website: fd.get("website") }),
      });
      const body = (await res.json().catch(() => ({}))) as Result;
      if (res.ok && body.ok) return setSent(true);
      setError(
        body.errors?.email ?? body.error ?? "Something went wrong. Please try again.",
      );
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent)
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        role="status"
        className="border-accent/40 rounded-md border p-4 text-sm outline-none"
      >
        <p className="font-medium">Check your inbox</p>
        <p className="text-muted mt-1">
          I sent a link to confirm your email. If it doesn&apos;t arrive in a few minutes,
          check spam. You won&apos;t be added until you confirm.
        </p>
      </div>
    );

  return (
    <form method="post" action="/api/subscribers" onSubmit={onSubmit} noValidate>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="sr-only">
            Email address
          </label>
          <input
            id={id}
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            placeholder="you@example.com"
            aria-invalid={!!error}
            aria-describedby={error ? `${id}-err` : undefined}
            className="border-line bg-bg-2 text-fg placeholder:text-muted hover:border-muted focus-visible:border-accent focus-visible:ring-accent-2 h-11 w-full rounded-md border px-3 transition-colors focus-visible:ring-2 focus-visible:outline-none aria-[invalid=true]:border-red-500"
          />
        </div>
        {/* Honeypot: invisible to people, tempting to bots. */}
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
        >
          <label>
            Website
            <input name="website" type="text" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <Button type="submit" loading={busy}>
          {busy ? "Sending" : buttonLabel}
        </Button>
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-2 text-sm text-red-500">
          {error}
        </p>
      )}
      <p className="text-muted mt-2 text-xs">
        One email per new project or role, nothing else. Confirm by email, unsubscribe any
        time.
      </p>
    </form>
  );
}
