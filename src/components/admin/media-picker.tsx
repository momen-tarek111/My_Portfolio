"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { PickerAsset } from "@/services/media-admin";

type Props = {
  name: string;
  label: string;
  hint?: string;
  error?: string;
  multiple?: boolean;
  initial: string[];
  lookup: Record<string, PickerAsset>;
};

export function MediaPicker({
  name,
  label,
  hint,
  error,
  multiple,
  initial,
  lookup,
}: Props) {
  const [ids, setIds] = useState<string[]>(initial);
  const [known, setKnown] = useState<Record<string, PickerAsset>>(lookup);
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<PickerAsset[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [q, setQ] = useState("");

  async function load(query: string) {
    setStatus("loading");
    try {
      const res = await fetch(`/api/admin/media?q=${encodeURIComponent(query)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error();
      const { assets } = (await res.json()) as { assets: PickerAsset[] };
      setResults(assets);
      setKnown((k) => ({ ...k, ...Object.fromEntries(assets.map((a) => [a.id, a])) }));
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  const pick = (id: string) => {
    if (multiple)
      setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
    else {
      setIds([id]);
      setOpen(false);
    }
  };
  const move = (i: number, d: -1 | 1) =>
    setIds((cur) => {
      const j = i + d;
      if (j < 0 || j >= cur.length) return cur;
      const next = [...cur];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const id = `picker-${name}`;
  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="text-sm font-medium">
        {label}
      </span>
      <input
        type="hidden"
        name={name}
        value={multiple ? ids.join("\n") : (ids[0] ?? "")}
      />
      {ids.length > 0 && (
        <ul aria-labelledby={id} className="flex flex-wrap gap-3">
          {ids.map((x, i) => {
            const a = known[x];
            return (
              <li
                key={x}
                className="border-line bg-bg-2 w-32 overflow-hidden rounded-md border"
              >
                {a ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Cloudinary-transformed thumbnail
                  <img src={a.thumb} alt={a.alt} className="h-24 w-full object-cover" />
                ) : (
                  <div className="text-muted flex h-24 items-center justify-center p-2 text-center text-xs">
                    Missing image
                  </div>
                )}
                <div className="flex items-center justify-between gap-1 p-1">
                  <button
                    type="button"
                    onClick={() => setIds((c) => c.filter((y) => y !== x))}
                    className="text-muted hover:text-accent rounded px-1.5 py-1 text-xs"
                    aria-label={`Remove ${a?.filename ?? "image"}`}
                  >
                    Remove
                  </button>
                  {multiple && ids.length > 1 && (
                    <span className="flex">
                      <button
                        type="button"
                        disabled={i === 0}
                        onClick={() => move(i, -1)}
                        aria-label="Move earlier"
                        className="text-muted hover:text-accent h-7 w-7 rounded disabled:opacity-30"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        disabled={i === ids.length - 1}
                        onClick={() => move(i, 1)}
                        aria-label="Move later"
                        className="text-muted hover:text-accent h-7 w-7 rounded disabled:opacity-30"
                      >
                        →
                      </button>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setOpen(true);
            void load(q);
          }}
        >
          {ids.length
            ? multiple
              ? "Add or remove images"
              : "Change image"
            : "Choose from library"}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-500">
          {error}
        </p>
      ) : hint ? (
        <p className="text-muted text-sm">{hint}</p>
      ) : null}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={multiple ? "Choose images" : "Choose an image"}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void load(q);
          }}
          className="flex gap-2"
        >
          <label htmlFor={`${id}-q`} className="sr-only">
            Search the library
          </label>
          <input
            id={`${id}-q`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, alt text or caption"
            className="border-line bg-bg text-fg h-10 min-w-0 flex-1 rounded-md border px-3 text-sm"
          />
          <Button type="submit" size="sm" variant="secondary">
            Search
          </Button>
        </form>
        <div className="mt-4 max-h-[50vh] overflow-y-auto" aria-live="polite">
          {status === "loading" && <p className="text-muted text-sm">Loading…</p>}
          {status === "error" && (
            <p role="alert" className="text-sm text-red-500">
              Couldn&apos;t load the library.
            </p>
          )}
          {status === "idle" && results.length === 0 && (
            <p className="text-muted text-sm">
              No images found.{" "}
              <a
                href="/admin/media"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent underline underline-offset-4"
              >
                Upload images
              </a>{" "}
              in the media library.
            </p>
          )}
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {results.map((a) => {
              const on = ids.includes(a.id);
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => pick(a.id)}
                    className={`block w-full overflow-hidden rounded-md border-2 ${on ? "border-accent" : "hover:border-line border-transparent"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary-transformed thumbnail */}
                    <img
                      src={a.thumb}
                      alt={a.alt}
                      className="aspect-square w-full object-cover"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        {multiple && (
          <div className="mt-4 flex justify-end">
            <Button onClick={() => setOpen(false)}>Done</Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
