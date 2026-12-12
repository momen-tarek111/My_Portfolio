"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { deleteResume, setCurrentResume } from "@/lib/admin/media-actions";
import { MAX_UPLOAD_BYTES, formatBytes } from "@/lib/media/sniff";
import type { ResumeRow } from "@/services/media-admin";

const when = (iso?: string) =>
  iso
    ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(iso),
      )
    : "";

export function ResumeManager({ versions }: { versions: ResumeRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [del, setDel] = useState<ResumeRow | null>(null);

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    setError("");
    if (!(file instanceof File) || file.size === 0)
      return setError("Choose a PDF to upload.");
    if (file.size > MAX_UPLOAD_BYTES)
      return setError(
        `That file is ${formatBytes(file.size)}. The limit is ${MAX_UPLOAD_BYTES / 1048576} MB.`,
      );
    fd.set("makeCurrent", fd.get("makeCurrent") === "on" ? "on" : "off");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/resume/upload", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return setError(body.error ?? "The upload failed.");
      toast("Resume uploaded.", "success");
      form.reset();
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const run = (fn: () => Promise<{ ok: boolean; message?: string }>, done: string) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast(done, "success");
        router.refresh();
        setDel(null);
      } else toast(r.message ?? "Something went wrong.", "error");
    });

  return (
    <div className="max-w-3xl space-y-10">
      <form
        ref={formRef}
        onSubmit={upload}
        noValidate
        className="border-line bg-bg-2 space-y-4 rounded-lg border p-5"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor="resume-file" className="text-sm font-medium">
            Resume PDF
          </label>
          <input
            id="resume-file"
            name="file"
            type="file"
            accept="application/pdf"
            className="file:bg-accent file:text-on-accent text-sm file:mr-3 file:rounded-md file:border-0 file:px-3 file:py-2 file:text-sm file:font-medium"
          />
          <p className="text-muted text-sm">
            PDF only, up to {MAX_UPLOAD_BYTES / 1048576} MB.
          </p>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            name="makeCurrent"
            defaultChecked
            className="accent-accent h-5 w-5 rounded"
          />
          Make this the current resume on the public site
        </label>
        <Button type="submit" loading={busy}>
          {busy ? "Uploading" : "Upload resume"}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-red-500">
            {error}
          </p>
        )}
      </form>

      <section aria-labelledby="versions">
        <h2 id="versions" className="mb-3 font-medium">
          Saved versions
        </h2>
        {versions.length === 0 ? (
          <p className="text-muted text-sm">
            No resume uploaded yet. The public Resume page shows “coming soon”.
          </p>
        ) : (
          <ul className="border-line divide-line bg-bg-2 divide-y rounded-lg border">
            {versions.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {v.filename}
                    {v.current && (
                      <span className="border-accent/40 text-accent ml-2 rounded-full border px-2 py-0.5 font-mono text-xs">
                        Current
                      </span>
                    )}
                  </p>
                  <p className="text-muted text-sm">
                    {formatBytes(v.size)} · {when(v.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    href={`/api/admin/resume/${v.id}`}
                    external
                    size="sm"
                    variant="secondary"
                  >
                    View
                  </Button>
                  {!v.current && (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={pending}
                      onClick={() =>
                        run(() => setCurrentResume(v.id), "Current resume updated.")
                      }
                    >
                      Set current
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-500 hover:text-red-500"
                    onClick={() => setDel(v)}
                  >
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {del && (
        <Modal open onClose={() => setDel(null)} title="Delete this resume?">
          <p className="text-muted">
            “{del.filename}” will be permanently deleted.
            {del.current &&
              " It is the current resume, so the public site will show “coming soon” until you set another one."}
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setDel(null)}>
              Keep it
            </Button>
            <Button
              loading={pending}
              onClick={() => run(() => deleteResume(del.id), "Resume deleted.")}
              className="bg-red-600 text-white hover:bg-red-700 hover:opacity-100"
            >
              Delete resume
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
