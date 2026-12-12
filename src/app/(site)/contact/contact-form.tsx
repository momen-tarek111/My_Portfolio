"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/form-fields";

type Errors = Partial<Record<"name" | "email" | "subject" | "message", string>>;
type Result = { ok: boolean; error?: string; errors?: Errors };

export function ContactForm({ email }: { email: string }) {
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const startedAt = useRef(0);
  const doneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  useEffect(() => {
    if (sent) doneRef.current?.focus(); // move keyboard and screen-reader focus to the confirmation
  }, [sent]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: fd.get("name"),
      email: fd.get("email"),
      subject: fd.get("subject"),
      message: fd.get("message"),
      website: fd.get("website"), // honeypot
      elapsedMs: startedAt.current ? Date.now() - startedAt.current : undefined,
    };
    setErrors({});
    setProblem("");
    setBusy(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as Result;
      if (res.ok && body.ok) return setSent(true);
      if (res.status === 422 && body.errors) {
        setErrors(body.errors);
        return setProblem("Please fix the highlighted fields.");
      }
      setProblem(
        body.error ?? "Something went wrong. Please try again, or email me directly.",
      );
    } catch {
      setProblem(
        "Couldn't reach the server. Check your connection and try again, or email me directly.",
      );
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
        className="border-accent/40 bg-bg-2 rounded-lg border p-6 outline-none"
      >
        <h2 className="text-xl font-semibold">Message sent</h2>
        <p className="text-muted mt-2">
          Thanks for reaching out. I&apos;ll reply by email.
        </p>
        <div className="mt-5">
          <Button variant="secondary" onClick={() => setSent(false)}>
            Send another message
          </Button>
        </div>
      </div>
    );

  return (
    <form
      method="post"
      action="/api/contact"
      onSubmit={onSubmit}
      noValidate
      className="grid gap-5"
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Input
          label="Name"
          name="name"
          autoComplete="name"
          maxLength={100}
          error={errors.name}
        />
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          error={errors.email}
        />
      </div>
      <Input label="Subject" name="subject" maxLength={150} error={errors.subject} />
      <Textarea label="Message" name="message" maxLength={5000} error={errors.message} />
      {/* Honeypot: invisible to people, tempting to bots. Off-screen rather than display:none so naive bots still fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div>
        <Button type="submit" size="lg" loading={busy}>
          {busy ? "Sending" : "Send message"}
        </Button>
        {problem && (
          <p role="alert" className="mt-4 text-sm text-red-500">
            {problem}{" "}
            <a href={`mailto:${email}`} className="underline underline-offset-4">
              {email}
            </a>
          </p>
        )}
      </div>
    </form>
  );
}
