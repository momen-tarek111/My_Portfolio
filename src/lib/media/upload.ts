import { createHash } from "node:crypto";
import { CloudinaryError, type CloudinaryConfig, type UploadResult } from "./cloudinary";
import { MAX_UPLOAD_BYTES, sanitizeFilename, sniffFileType } from "./sniff";

/** Framework-free upload handlers (validation + orchestration) so they can be tested without Next, Mongo or Cloudinary. */
export type Reply = { status: number; body: Record<string, unknown> };
const fail = (status: number, error: string): Reply => ({ status, body: { error } });

const text = (v: FormDataEntryValue | null, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

async function readFile(
  form: FormData,
): Promise<{ file: File; bytes: Uint8Array } | Reply> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0)
    return fail(400, "Choose a file to upload.");
  if (file.size > MAX_UPLOAD_BYTES)
    return fail(
      413,
      `That file is too large. The limit is ${MAX_UPLOAD_BYTES / 1048576} MB.`,
    );
  return { file, bytes: new Uint8Array(await file.arrayBuffer()) };
}
const isReply = (x: unknown): x is Reply =>
  typeof x === "object" && x !== null && "status" in x;

export type ImageDeps = {
  cloudinary: CloudinaryConfig | null;
  dbReady: boolean;
  upload: (
    cfg: CloudinaryConfig,
    f: { data: Uint8Array; filename: string; mime: string },
  ) => Promise<UploadResult>;
  save: (a: {
    up: UploadResult;
    filename: string;
    alt: string;
    caption?: string;
  }) => Promise<{ id: string }>;
  discard: (cfg: CloudinaryConfig, publicId: string) => Promise<unknown>;
};

export async function processImageUpload(
  form: FormData,
  deps: ImageDeps,
): Promise<Reply> {
  if (!deps.cloudinary)
    return fail(
      503,
      "Image uploads aren't configured. Set the CLOUDINARY_* environment variables.",
    );
  const read = await readFile(form);
  if (isReply(read)) return read;

  const alt = text(form.get("alt"), 300);
  if (!alt) return fail(400, "Add alt text describing the image.");
  const caption = text(form.get("caption"), 500) || undefined;

  const type = sniffFileType(read.bytes);
  if (!type || type.kind !== "image")
    return fail(400, "Only PNG, JPEG, WebP or GIF images are allowed.");

  if (!deps.dbReady) return fail(503, "The database isn't configured.");

  const filename = sanitizeFilename(read.file.name, `image.${type.ext}`);
  let up: UploadResult;
  try {
    up = await deps.upload(deps.cloudinary, {
      data: read.bytes,
      filename,
      mime: type.mime,
    });
  } catch (e) {
    return fail(
      502,
      e instanceof CloudinaryError ? e.message : "The upload failed. Try again.",
    );
  }
  try {
    const { id } = await deps.save({ up, filename, alt, caption });
    return { status: 201, body: { id } };
  } catch {
    await deps.discard(deps.cloudinary, up.publicId).catch(() => {}); // don't leave an orphan in Cloudinary
    return fail(500, "The image was uploaded but couldn't be saved. Try again.");
  }
}

export type ResumeDeps = {
  dbReady: boolean;
  count: () => Promise<number>;
  insert: (d: {
    filename: string;
    size: number;
    sha256: string;
    data: Uint8Array;
  }) => Promise<{ id: string }>;
  makeCurrent: (id: string) => Promise<void>;
};
export const MAX_RESUME_VERSIONS = 10;

export async function processResumeUpload(
  form: FormData,
  deps: ResumeDeps,
): Promise<Reply> {
  const read = await readFile(form);
  if (isReply(read)) return read;
  const type = sniffFileType(read.bytes);
  if (!type || type.kind !== "pdf") return fail(400, "The resume must be a PDF file.");
  if (!deps.dbReady) return fail(503, "The database isn't configured.");
  if ((await deps.count()) >= MAX_RESUME_VERSIONS)
    return fail(
      409,
      `You already have ${MAX_RESUME_VERSIONS} saved versions. Delete an old one first.`,
    );

  const { id } = await deps.insert({
    filename: sanitizeFilename(read.file.name, "resume.pdf"),
    size: read.bytes.byteLength,
    sha256: createHash("sha256").update(read.bytes).digest("hex"),
    data: read.bytes,
  });
  const makeCurrent = form.get("makeCurrent") !== "off";
  if (makeCurrent) await deps.makeCurrent(id);
  return { status: 201, body: { id, current: makeCurrent } };
}
