"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-fields";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  deleteMedia,
  updateMedia,
  type DeleteMediaResult,
} from "@/lib/admin/media-actions";
import type { ActionState } from "@/lib/admin/form";
import { MAX_UPLOAD_BYTES, formatBytes } from "@/lib/media/sniff";
import type { LibraryAsset } from "@/services/media-admin";

function Uploader({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    setError("");
    if (!(file instanceof File) || file.size === 0)
      return setError("Choose an image to upload.");
    if (file.size > MAX_UPLOAD_BYTES)
      return setError(
        `That file is ${formatBytes(file.size)}. The limit is ${MAX_UPLOAD_BYTES / 1048576} MB.`,
      );
    if (!String(fd.get("alt") ?? "").trim())
      return setError("Add alt text describing the image.");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) return setError(body.error ?? "The upload failed.");
      toast("Image uploaded.", "success");
      form.reset();
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!enabled)
    return (
      <p role="status" className="border-line bg-bg-2 rounded-lg border p-4 text-sm">
        Uploads are off. Set <code className="font-mono">CLOUDINARY_CLOUD_NAME</code>,{" "}
        <code className="font-mono">CLOUDINARY_API_KEY</code> and{" "}
        <code className="font-mono">CLOUDINARY_API_SECRET</code>, then restart.
      </p>
    );

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      className="border-line bg-bg-2 grid grid-cols-1 gap-4 rounded-lg border p-5 md:grid-cols-2"
    >
      <div className="flex flex-col gap-1.5 md:col-span-2">
        <label htmlFor="upload-file" className="text-sm font-medium">
          Image
        </label>
        <input
          id="upload-file"
          name="file"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="file:bg-accent file:text-on-accent text-sm file:mr-3 file:rounded-md file:border-0 file:px-3 file:py-2 file:text-sm file:font-medium"
        />
        <p className="text-muted text-sm">
          PNG, JPEG, WebP or GIF, up to {MAX_UPLOAD_BYTES / 1048576} MB.
        </p>
      </div>
      <Input
        label="Alt text"
        name="alt"
        hint="Describe the image for people who can't see it."
      />
      <Input label="Caption (optional)" name="caption" />
      <div className="md:col-span-2">
        <Button type="submit" loading={busy}>
          {busy ? "Uploading" : "Upload image"}
        </Button>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-500">
            {error}
          </p>
        )}
      </div>
    </form>
  );
}

function EditModal({ asset, onClose }: { asset: LibraryAsset; onClose: () => void }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    updateMedia.bind(null, asset.id),
    {},
  );
  const { toast } = useToast();
  const router = useRouter();
  useEffect(() => {
    if (state.ok) {
      toast("Saved.", "success");
      router.refresh();
      onClose();
    }
  }, [state, toast, router, onClose]);
  return (
    <Modal open onClose={onClose} title="Image details">
      <form action={action} className="grid gap-4">
        <Input
          label="Alt text"
          name="alt"
          defaultValue={state.values?.alt ?? asset.alt}
          error={state.errors?.alt}
        />
        <Input label="Caption" name="caption" defaultValue={asset.caption ?? ""} />
        {state.message && !state.ok && (
          <p role="alert" className="text-sm text-red-500">
            {state.message}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteModal({ asset, onClose }: { asset: LibraryAsset; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<DeleteMediaResult | null>(null);
  const usage = result?.usage ?? asset.usage;
  const inUse = usage.length > 0;

  function run(force: boolean) {
    start(async () => {
      const res = await deleteMedia(asset.id, force);
      if (res.ok) {
        toast("Image deleted.", "success");
        router.refresh();
        onClose();
      } else setResult(res);
    });
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={inUse ? "This image is in use" : "Delete image?"}
    >
      <p className="text-muted">
        “{asset.filename}” will be removed from the library and from Cloudinary. This
        can&apos;t be undone.
      </p>
      {inUse && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-500/50 p-3 text-sm"
        >
          <p className="font-medium text-red-500">
            Deleting it will also remove it from:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {usage.map((u) => (
              <li key={u.label}>
                <a href={u.href} className="underline underline-offset-4">
                  {u.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {result?.message && (
        <p role="alert" className="mt-4 text-sm text-red-500">
          {result.message}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="ghost" onClick={onClose}>
          Keep it
        </Button>
        <Button
          loading={pending}
          onClick={() => run(inUse)}
          className="bg-red-600 text-white hover:bg-red-700 hover:opacity-100"
        >
          {inUse ? "Delete anyway" : "Delete image"}
        </Button>
      </div>
    </Modal>
  );
}

export function MediaLibrary({
  assets,
  q,
  uploadsEnabled,
}: {
  assets: LibraryAsset[];
  q: string;
  uploadsEnabled: boolean;
}) {
  const { toast } = useToast();
  const [edit, setEdit] = useState<LibraryAsset | null>(null);
  const [del, setDel] = useState<LibraryAsset | null>(null);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast("Image URL copied.", "success");
    } catch {
      toast("Couldn't copy. Select the URL manually.", "error");
    }
  }

  return (
    <div className="space-y-8">
      <Uploader enabled={uploadsEnabled} />

      <form role="search" className="flex max-w-lg gap-2">
        <label htmlFor="media-q" className="sr-only">
          Search the library
        </label>
        <input
          id="media-q"
          name="q"
          defaultValue={q}
          placeholder="Search by name, alt text or caption"
          className="border-line bg-bg-2 h-11 min-w-0 flex-1 rounded-md border px-3 text-sm"
        />
        <Button type="submit" variant="secondary">
          Search
        </Button>
        {q && (
          <Button href="/admin/media" variant="ghost">
            Clear
          </Button>
        )}
      </form>

      {assets.length === 0 ? (
        <p className="text-muted">
          {q
            ? "No images match your search."
            : "No images yet. Upload your first one above."}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((a) => (
            <li
              key={a.id}
              className="border-line bg-bg-2 overflow-hidden rounded-lg border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary-transformed thumbnail */}
              <img
                src={a.thumb}
                alt={a.alt}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
              <div className="space-y-3 p-4">
                <div>
                  <p className="truncate font-medium" title={a.filename}>
                    {a.filename}
                  </p>
                  <p className="text-muted text-sm">
                    {a.width}×{a.height} · {a.format?.toUpperCase()} ·{" "}
                    {formatBytes(a.bytes)}
                  </p>
                  <p className="mt-1 truncate text-sm" title={a.alt}>
                    {a.alt}
                  </p>
                  <p
                    className={`mt-1 text-xs ${a.usage.length ? "text-accent" : "text-muted"}`}
                  >
                    {a.usage.length
                      ? `Used in ${a.usage.length} place${a.usage.length > 1 ? "s" : ""}`
                      : "Unused"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => copy(a.url)}>
                    Copy URL
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setEdit(a)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDel(a)}
                    className="text-red-500 hover:text-red-500"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {edit && <EditModal key={edit.id} asset={edit} onClose={() => setEdit(null)} />}
      {del && <DeleteModal key={del.id} asset={del} onClose={() => setDel(null)} />}
    </div>
  );
}
