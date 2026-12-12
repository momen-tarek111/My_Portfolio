"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BOOT_TIMING, bootSchedule, markBootSeen, type BootLine } from "@/lib/boot";

type Phase = "idle" | "running" | "leaving" | "done";

/**
 * The terminal overlay. Lines are in the server HTML but hidden until the inline gate script arms the page.
 * Once armed and hydrated it remembers the visit straight away (so a reload never repeats it), types the lines in,
 * then wipes away. Anything skips it: the button, Escape, Enter, Space, a click, or navigating elsewhere.
 */
export function BootRunner({ lines }: { lines: BootLine[] }) {
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const [count, setCount] = useState(0);
  const skipRef = useRef<HTMLButtonElement>(null);
  const startedOn = useRef<string | null>(null);

  // start (only if the gate script armed it)
  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute("data-boot") !== "pending") return;
    startedOn.current = pathname;
    markBootSeen({ local: localStorage, session: sessionStorage });
    const { at, total } = bootSchedule(lines);
    const timers = at.map((ms, i) => window.setTimeout(() => setCount(i + 1), ms));
    timers.push(window.setTimeout(() => setPhase("leaving"), total));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starting the sequence is the effect's job
    setPhase("running");
    skipRef.current?.focus({ preventScroll: true });
    return () => timers.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per mount
  }, []);

  // finish
  useEffect(() => {
    if (phase !== "leaving") return;
    const id = window.setTimeout(() => {
      document.documentElement.setAttribute("data-boot", "done");
      setPhase("done");
    }, BOOT_TIMING.exitMs);
    return () => window.clearTimeout(id);
  }, [phase]);

  // skip on key / navigation
  useEffect(() => {
    if (phase !== "running") return;
    const skip = () => setPhase("leaving");
    const onKey = (e: KeyboardEvent) => {
      if (["Escape", "Enter", " "].includes(e.key)) skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  // leaving the home page ends it at once
  useEffect(() => {
    if (phase === "running" && startedOn.current && pathname !== startedOn.current) setPhase("leaving");
  }, [pathname, phase]);

  if (phase === "done") return null;
  return (
    <div
      className={`boot-overlay${phase === "leaving" ? " boot-leaving" : ""}`}
      role="dialog"
      aria-label="Introduction"
      onClick={() => phase === "running" && setPhase("leaving")}
    >
      <div className="boot-terminal font-mono text-sm sm:text-base">
        {lines.map((l, i) => (
          <p
            key={i}
            className={l.kind === "cmd" ? "boot-cmd" : "boot-out"}
            data-shown={phase !== "idle" ? i < count : undefined}
          >
            {l.kind === "cmd" && <span aria-hidden="true">{"> "}</span>}
            {l.text}
          </p>
        ))}
        <span className="boot-caret" aria-hidden="true" />
      </div>
      <button ref={skipRef} type="button" className="boot-skip font-mono" onClick={() => setPhase("leaving")}>
        Skip intro <span aria-hidden="true">↵</span>
      </button>
    </div>
  );
}
