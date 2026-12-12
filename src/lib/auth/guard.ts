import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "./config";
import { type SessionPayload, verifySessionToken } from "./session";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Rejects cross-site mutations: the Origin (or Referer) host must equal the request Host. */
export async function isSameOrigin(): Promise<boolean> {
  const h = await headers();
  const host = h.get("host");
  const source = h.get("origin") ?? h.get("referer");
  if (!host || !source) return false;
  try {
    return new URL(source).host === host;
  } catch {
    return false;
  }
}

type Handler<C> = (
  req: Request,
  ctx: C,
  session: SessionPayload,
) => Promise<Response> | Response;

/**
 * Wraps a route handler: 401 without a valid session, 403 for cross-origin mutations.
 * Every /api/admin/* handler (Phase 5+) must be exported through this.
 */
export function withAdmin<C = unknown>(handler: Handler<C>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    const jar = await cookies();
    const session = await verifySessionToken(jar.get(SESSION_COOKIE)?.value);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!SAFE_METHODS.has(req.method) && !(await isSameOrigin())) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const res = await handler(req, ctx, session);
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
}
