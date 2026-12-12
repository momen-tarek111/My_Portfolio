/** Identify uploads by their leading bytes. Never trust the filename or the browser-supplied MIME type. */

export type DetectedType = { kind: "image" | "pdf"; mime: string; ext: string };

const startsWith = (b: Uint8Array, sig: number[], offset = 0) =>
  sig.every((v, i) => b[offset + i] === v);
const ascii = (b: Uint8Array, s: string, offset = 0) =>
  [...s].every((c, i) => b[offset + i] === c.charCodeAt(0));

export function sniffFileType(b: Uint8Array): DetectedType | null {
  if (b.length < 12) return null;
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return { kind: "image", mime: "image/png", ext: "png" };
  if (startsWith(b, [0xff, 0xd8, 0xff]))
    return { kind: "image", mime: "image/jpeg", ext: "jpg" };
  if (ascii(b, "GIF87a") || ascii(b, "GIF89a"))
    return { kind: "image", mime: "image/gif", ext: "gif" };
  if (ascii(b, "RIFF") && ascii(b, "WEBP", 8))
    return { kind: "image", mime: "image/webp", ext: "webp" };
  if (ascii(b, "%PDF-")) return { kind: "pdf", mime: "application/pdf", ext: "pdf" };
  return null; // SVG, HTML, executables, archives… are all refused
}

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // stays under serverless request body limits (~4.5 MB)

/** Safe display/download filename: no paths, no control or odd characters, bounded length. */
export function sanitizeFilename(name: string, fallback = "file"): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  const stem = (dot > 0 ? base.slice(0, dot) : base)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._ -]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "")
    .slice(0, 80);
  const ext =
    dot > 0
      ? base
          .slice(dot + 1)
          .replace(/[^A-Za-z0-9]/g, "")
          .toLowerCase()
          .slice(0, 5)
      : "";
  const s = stem || fallback;
  return ext ? `${s}.${ext}` : s;
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const formatBytes = (n: number) =>
  n < 1024
    ? `${n} B`
    : n < 1048576
      ? `${(n / 1024).toFixed(0)} KB`
      : `${(n / 1048576).toFixed(1)} MB`;
