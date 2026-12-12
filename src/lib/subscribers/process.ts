import { type Reply, parseBody } from "@/lib/contact/process";
import { subscriberInput } from "@/lib/validation/subscriber";
import type { SignupOutcome } from "./lifecycle";

/** Framework-free handler for POST /api/subscribers. Every decision is here so it can be tested without Next or Mongo. */
export const MAX_BODY_BYTES = 2_000;
export const LIMITS = {
  ip: { limit: 5, windowMs: 3_600_000 },
  email: { limit: 3, windowMs: 3_600_000 },
  global: { limit: 100, windowMs: 3_600_000 },
};
export type { Reply };

export type SignupRequest = {
  origin: string | null;
  host: string | null;
  contentType: string | null;
  rawBody: string;
  ip: string;
};

export type SignupDeps = {
  /** Database and token secret are both configured. */
  ready: boolean;
  rateLimit: (
    scope: string,
    id: string,
    limit: number,
    windowMs: number,
  ) => Promise<{ allowed: boolean; retryAfterSec: number }>;
  register: (email: string) => Promise<SignupOutcome>;
  /** Schedules the confirmation email. Must not throw into the request. */
  sendConfirmation: (email: string, token: string) => void;
};

const fail = (
  status: number,
  error: string,
  extra: Record<string, unknown> = {},
  headers?: Record<string, string>,
): Reply => ({ status, body: { ok: false, error, ...extra }, headers });
const OK: Reply = { status: 200, body: { ok: true } };
const UNAVAILABLE = "Sign-up is temporarily unavailable. Please try again later.";
const wait = (s: number) =>
  `Too many attempts from your connection. Try again in ${Math.max(1, Math.ceil(s / 60))} minute${s > 90 ? "s" : ""}.`;

export async function processSignup(
  req: SignupRequest,
  deps: SignupDeps,
): Promise<Reply> {
  // 1. Cross-site browser posts are refused. Requests with no Origin still hit every limit below.
  if (req.origin) {
    let sameHost = false;
    try {
      sameHost = new URL(req.origin).host === req.host;
    } catch {}
    if (!sameHost) return fail(403, "Forbidden.");
  }
  // 2. Size, then shape.
  if (Buffer.byteLength(req.rawBody) > MAX_BODY_BYTES)
    return fail(413, "That request is too large.");
  const body = parseBody(req.contentType, req.rawBody);
  if (!body) return fail(400, "Invalid request.");

  // 3. Honeypot: pretend success, do nothing.
  if (typeof body.website === "string" && body.website.trim() !== "") return OK;

  // 4. Throttle before doing more work. A broken limiter fails closed.
  const throttled = async (
    scope: string,
    id: string,
    cfg: { limit: number; windowMs: number },
  ): Promise<Reply | null> => {
    try {
      const r = await deps.rateLimit(scope, id, cfg.limit, cfg.windowMs);
      return r.allowed
        ? null
        : fail(
            429,
            wait(r.retryAfterSec),
            { retryAfterSec: r.retryAfterSec },
            { "Retry-After": String(r.retryAfterSec) },
          );
    } catch {
      return fail(503, UNAVAILABLE);
    }
  };
  for (const [scope, id, cfg] of [
    ["subscribe-ip", req.ip, LIMITS.ip],
    ["subscribe-all", "all", LIMITS.global],
  ] as const) {
    const blocked = await throttled(scope, id, cfg);
    if (blocked) return blocked;
  }

  // 5. Validate.
  const parsed = subscriberInput.safeParse({ email: body.email });
  if (!parsed.success)
    return fail(422, parsed.error.issues[0]?.message ?? "Enter a valid email address.", {
      errors: { email: parsed.error.issues[0]?.message },
    });
  const { email } = parsed.data;
  const blocked = await throttled("subscribe-email", email, LIMITS.email);
  if (blocked) return blocked;

  if (!deps.ready) return fail(503, UNAVAILABLE);

  // 6. Register. The visitor gets the SAME answer whether the address is new, pending or already confirmed,
  //    so this form can't be used to find out who is subscribed.
  try {
    const r = await deps.register(email);
    if (r.outcome === "created" || r.outcome === "resent") {
      try {
        deps.sendConfirmation(email, r.token);
      } catch {} // the pending record is saved; a retry after the cooldown sends a fresh link
    }
    return OK;
  } catch {
    return fail(500, "Something went wrong. Please try again.");
  }
}
