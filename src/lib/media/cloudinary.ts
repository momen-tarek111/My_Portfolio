import { createHash } from "node:crypto";

export type CloudinaryConfig = { cloudName: string; apiKey: string; apiSecret: string };

export function getCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

type Param = string | number | boolean | undefined;

/** Cloudinary signature: sha1 of "k=v&k=v" (keys sorted, empty values dropped) followed directly by the API secret. */
export function signParams(params: Record<string, Param>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1")
    .update(toSign + apiSecret)
    .digest("hex");
}

export type UploadResult = {
  publicId: string;
  url: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
};

export class CloudinaryError extends Error {}

type Fetch = typeof fetch;
const API = "https://api.cloudinary.com/v1_1";

export const ALLOWED_FORMATS = "png,jpg,jpeg,webp,gif";

export async function uploadImage(
  cfg: CloudinaryConfig,
  file: { data: Uint8Array; filename: string; mime: string },
  folder = "portfolio",
  fetchImpl: Fetch = fetch,
): Promise<UploadResult> {
  const signed = {
    allowed_formats: ALLOWED_FORMATS,
    folder,
    timestamp: Math.floor(Date.now() / 1000),
    unique_filename: true,
    use_filename: true,
  };
  const form = new FormData();
  for (const [k, v] of Object.entries(signed)) form.set(k, String(v));
  form.set("api_key", cfg.apiKey);
  form.set("signature", signParams(signed, cfg.apiSecret)); // the secret itself is never sent
  form.set("file", new Blob([file.data as BlobPart], { type: file.mime }), file.filename);

  let res: Response;
  try {
    res = await fetchImpl(`${API}/${cfg.cloudName}/image/upload`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new CloudinaryError("Couldn't reach Cloudinary.");
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !body) {
    const msg =
      typeof (body?.error as { message?: string } | undefined)?.message === "string"
        ? (body!.error as { message: string }).message
        : `status ${res.status}`;
    throw new CloudinaryError(`Cloudinary rejected the upload (${msg}).`);
  }
  const { public_id, secure_url, width, height, format, bytes } = body as Record<
    string,
    unknown
  >;
  if (
    typeof public_id !== "string" ||
    typeof secure_url !== "string" ||
    !secure_url.startsWith("https://")
  ) {
    throw new CloudinaryError("Unexpected response from Cloudinary.");
  }
  return {
    publicId: public_id,
    url: secure_url,
    width: Number(width) || 0,
    height: Number(height) || 0,
    format: String(format ?? ""),
    bytes: Number(bytes) || 0,
  };
}

/** Resolves to "ok" or "not found" (already gone). Throws CloudinaryError for anything else. */
export async function destroyImage(
  cfg: CloudinaryConfig,
  publicId: string,
  fetchImpl: Fetch = fetch,
): Promise<"ok" | "not found"> {
  const signed = { public_id: publicId, timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  for (const [k, v] of Object.entries(signed)) form.set(k, String(v));
  form.set("api_key", cfg.apiKey);
  form.set("signature", signParams(signed, cfg.apiSecret));
  let res: Response;
  try {
    res = await fetchImpl(`${API}/${cfg.cloudName}/image/destroy`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new CloudinaryError("Couldn't reach Cloudinary.");
  }
  const body = (await res.json().catch(() => null)) as { result?: string } | null;
  if (body?.result === "ok" || body?.result === "not found") return body.result;
  throw new CloudinaryError("Cloudinary didn't confirm the deletion.");
}
