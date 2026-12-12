import { clientIpFrom } from "@/lib/http/client-ip";
import { isTokenShape } from "./tokens";

/** Small request helpers shared by the subscriber routes (kept free of Next imports so they can be tested). */
export const clientIp = (req: Request) => clientIpFrom(req.headers);

/** Browsers send Origin on cross-site posts; a mismatch is refused. No Origin (mail providers, curl) is allowed. */
export function originAllowed(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export const tokenFromUrl = (req: Request): string | null => {
  const t = new URL(req.url).searchParams.get("token");
  return isTokenShape(t) ? t : null;
};

/** Reads `token` from the query string or a small form/JSON body. `oneClick` marks RFC 8058 unsubscribe posts. */
export async function readTokenRequest(req: Request) {
  const fromUrl = tokenFromUrl(req);
  let body = "";
  try {
    body = (await req.text()).slice(0, 1_000);
  } catch {}
  let token = fromUrl;
  let oneClick = false;
  const type = req.headers.get("content-type") ?? "";
  if (type.includes("application/x-www-form-urlencoded")) {
    const p = new URLSearchParams(body);
    oneClick = p.get("List-Unsubscribe") === "One-Click";
    const t = p.get("token");
    if (!token && isTokenShape(t)) token = t;
  } else if (type.includes("application/json")) {
    try {
      const t = (JSON.parse(body) as { token?: unknown }).token;
      if (!token && isTokenShape(t)) token = t;
    } catch {}
  }
  return { token, oneClick, isForm: type.includes("application/x-www-form-urlencoded") };
}

export const redirectTo = (path: string) =>
  new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "no-store" },
  });
