"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast";

export type ReorderItem = {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  badges?: { label: string; tone?: "accent" | "muted" }[];
  extra?: React.ReactNode; // e.g. a visibility switch
};

/** Drag to reorder, or use the arrow buttons (keyboard and touch friendly). Saves on every change. */
export function ReorderList({
  items: initial,
  label,
  action,
}: {
  items: ReorderItem[];
  label: string;
  action: (ids: string[]) => Promise<{ ok: boolean; message?: string }>;
}) {
  const [items, setItems] = useState(initial);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [announce, setAnnounce] = useState("");
  const [pending, start] = useTransition();
  const { toast } = useToast();

  function move(from: number, to: number) {
    if (to < 0 || to >= items.length || from === to) return;
    const prev = items;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setItems(next);
    start(async () => {
      const res = await action(next.map((i) => i.id));
      if (res.ok)
        setAnnounce(`${moved.title} moved to position ${to + 1} of ${next.length}.`);
      else {
        setItems(prev);
        toast(res.message ?? "Couldn't save the new order.", "error");
      }
    });
  }

  const arrow =
    "text-muted hover:text-accent hover:bg-bg flex h-9 w-9 items-center justify-center rounded-md disabled:opacity-30 disabled:pointer-events-none";

  return (
    <div aria-busy={pending}>
      <ul
        aria-label={label}
        className="border-line divide-line bg-bg-2 divide-y rounded-lg border"
      >
        {items.map((it, i) => (
          <li
            key={it.id}
            draggable
            onDragStart={() => setDragFrom(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragFrom !== null) move(dragFrom, i);
              setDragFrom(null);
            }}
            onDragEnd={() => setDragFrom(null)}
            className={`flex items-center gap-3 p-3 ${dragFrom === i ? "opacity-50" : ""}`}
          >
            <span aria-hidden className="text-muted cursor-grab px-1 select-none">
              ⠿
            </span>
            <div className="min-w-0 flex-1">
              <Link
                href={it.href}
                className="hover:text-accent block truncate font-medium"
              >
                {it.title}
              </Link>
              {it.subtitle && (
                <p className="text-muted truncate text-sm">{it.subtitle}</p>
              )}
            </div>
            {it.extra}
            <div className="hidden gap-2 sm:flex">
              {it.badges?.map((b) => (
                <span
                  key={b.label}
                  className={`rounded-full border px-2 py-0.5 font-mono text-xs ${b.tone === "accent" ? "border-accent/40 text-accent" : "border-line text-muted"}`}
                >
                  {b.label}
                </span>
              ))}
            </div>
            <button
              type="button"
              className={arrow}
              disabled={i === 0 || pending}
              onClick={() => move(i, i - 1)}
              aria-label={`Move ${it.title} up`}
            >
              ↑
            </button>
            <button
              type="button"
              className={arrow}
              disabled={i === items.length - 1 || pending}
              onClick={() => move(i, i + 1)}
              aria-label={`Move ${it.title} down`}
            >
              ↓
            </button>
          </li>
        ))}
      </ul>
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );
}
