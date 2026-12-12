"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export type ProjectOption = { id: string; title: string; category: string };

const MAX = 6;

/** Ordered multi-pick of published projects. Stored as one id per line in a hidden input. */
export function ProjectPicker({
  name,
  label,
  hint,
  error,
  initial,
  options,
}: {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  initial: string[];
  options: ProjectOption[];
}) {
  const [ids, setIds] = useState<string[]>(initial);
  const [next, setNext] = useState("");
  const byId = new Map(options.map((o) => [o.id, o]));
  const available = options.filter((o) => !ids.includes(o.id));

  const move = (i: number, d: -1 | 1) =>
    setIds((cur) => {
      const j = i + d;
      if (j < 0 || j >= cur.length) return cur;
      const copy = [...cur];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const labelId = `picker-${name}`;
  const btn =
    "text-muted hover:text-accent hover:bg-bg flex h-9 w-9 items-center justify-center rounded-md disabled:opacity-30 disabled:pointer-events-none";

  return (
    <div className="flex flex-col gap-2">
      <span id={labelId} className="text-sm font-medium">
        {label}
      </span>
      <input type="hidden" name={name} value={ids.join("\n")} />
      {ids.length === 0 ? (
        <p className="text-muted text-sm">No projects picked yet.</p>
      ) : (
        <ol
          aria-labelledby={labelId}
          className="border-line divide-line bg-bg-2 divide-y rounded-lg border"
        >
          {ids.map((id, i) => {
            const p = byId.get(id);
            return (
              <li key={id} className="flex items-center gap-2 p-2 pl-3">
                <span className="text-muted w-5 font-mono text-xs">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">
                  {p ? (
                    p.title
                  ) : (
                    <span className="text-red-500">
                      Unavailable project (unpublished or deleted)
                    </span>
                  )}
                  {p && <span className="text-muted ml-2 text-sm">{p.category}</span>}
                </span>
                <button
                  type="button"
                  className={btn}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  aria-label={`Move ${p?.title ?? "project"} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={btn}
                  disabled={i === ids.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label={`Move ${p?.title ?? "project"} down`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="text-muted rounded-md px-2 py-1 text-sm hover:text-red-500"
                  onClick={() => setIds((c) => c.filter((x) => x !== id))}
                  aria-label={`Remove ${p?.title ?? "project"}`}
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {ids.length < MAX && available.length > 0 && (
        <div className="flex gap-2">
          <label htmlFor={`${labelId}-add`} className="sr-only">
            Add a project
          </label>
          <select
            id={`${labelId}-add`}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className="border-line bg-bg-2 text-fg h-10 min-w-0 flex-1 rounded-md border px-3 text-sm"
          >
            <option value="">Add a project…</option>
            {available.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            variant="secondary"
            disabled={!next}
            onClick={() => {
              setIds((c) => [...c, next]);
              setNext("");
            }}
          >
            Add
          </Button>
        </div>
      )}
      {ids.length >= MAX && (
        <p className="text-muted text-sm">That&apos;s the maximum of {MAX}.</p>
      )}
      {error ? (
        <p role="alert" className="text-sm text-red-500">
          {error}
        </p>
      ) : hint ? (
        <p className="text-muted text-sm">{hint}</p>
      ) : null}
    </div>
  );
}
