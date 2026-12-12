import { type ContactInput, contactInput } from "@/lib/validation/contact";
import { assessSubmission, fingerprint } from "./spam";

/** Framework-free handler for POST /api/contact: every decision is here so it can be tested without Next or Mongo. */
export const MAX_BODY_BYTES = 16_000;
export const LIMITS = {
  ip: { limit: 5, windowMs: 3_600_000 },
  email: { limit: 3, windowMs: 3_600_000 },
  global: { limit: 60, windowMs: 3_600_000 },
};

export type ContactRequest = {
  origin: string | null;
  host: string | null;
  contentType: string | null;
  rawBody: string;
  ip: string;
};
export type Reply = {
  status: number;
  body: Record<string, unknown>;
  headers?: Record<string, string>;
};
export type StoredMessage = ContactInput & {
  status: "new" | "archived";
  flags: string[];
  fingerprint: string;
  emailStatus: "pending" | "skipped";
};

export type ContactDeps = {
  dbReady: boolean;
  rateLimit: (
    scope: string,
    id: string,
    limit: number,
    windowMs: number,
  ) => Promise<{ allowed: boolean; retryAfterSec: number }>;
  isDuplicate: (fingerprint: string) => Promise<boolean>;
  save: (doc: StoredMessage, ip: string) => Promise<{ id: string }>;
  /** Schedules the notification email. Must not throw into the request. */
  notify: (id: string, message: ContactInput) => void;
};

const fail = (
  status: number,
  error: string,
  extra: Record<string, unknown> = {},
  headers?: Record<string, string>,
): Reply => ({ status, body: { ok: false, error, ...extra }, headers });
const OK: Reply = { status: 200, body: { ok: true } };

export function parseBody(
  contentType: string | null,
  raw: string,
): Record<string, unknown> | null {
  try {
    if (contentType?.includes("application/x-www-form-urlencoded"))
      return Object.fromEntries(new URLSearchParams(raw));
    const v = JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

const wait = (s: number) =>
  `Too many messages from your connection. Try again in ${Math.max(1, Math.ceil(s / 60))} minute${s > 90 ? "s" : ""}.`;

export async function processContact(
  req: ContactRequest,
  deps: ContactDeps,
): Promise<Reply> {
  // 1. Cross-site browser posts are refused. Requests with no Origin (curl, server-side) still hit every limit below.
  if (req.origin) {
    let sameHost = false;
    try {
      sameHost = new URL(req.origin).host === req.host;
    } catch {}
    if (!sameHost) return fail(403, "Forbidden.");
  }
  // 2. Size, then shape.
  if (Buffer.byteLength(req.rawBody) > MAX_BODY_BYTES)
    return fail(413, "That message is too large.");
  const body = parseBody(req.contentType, req.rawBody);
  if (!body) return fail(400, "Invalid request.");

  // 3. Honeypot: pretend success so bots learn nothing, store nothing.
  const early = assessSubmission({
    honeypot: body.website,
    name: "",
    subject: "",
    message: "",
  });
  if (early.drop) return OK;

  // 4. Throttle before doing any more work. A broken limiter fails closed.
  try {
    for (const [scope, id, cfg] of [
      ["contact-ip", req.ip, LIMITS.ip],
      ["contact-all", "all", LIMITS.global],
    ] as const) {
      const r = await deps.rateLimit(scope, id, cfg.limit, cfg.windowMs);
      if (!r.allowed)
        return fail(
          429,
          wait(r.retryAfterSec),
          { retryAfterSec: r.retryAfterSec },
          { "Retry-After": String(r.retryAfterSec) },
        );
    }
  } catch {
    return fail(
      503,
      "The contact form is temporarily unavailable. Please email me directly.",
    );
  }

  // 5. Validate.
  const parsed = contactInput.safeParse({
    name: body.name,
    email: body.email,
    subject: body.subject,
    message: body.message,
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    return fail(422, "Please fix the highlighted fields.", { errors });
  }
  const msg = parsed.data;

  try {
    const r = await deps.rateLimit(
      "contact-email",
      msg.email,
      LIMITS.email.limit,
      LIMITS.email.windowMs,
    );
    if (!r.allowed)
      return fail(
        429,
        wait(r.retryAfterSec),
        { retryAfterSec: r.retryAfterSec },
        { "Retry-After": String(r.retryAfterSec) },
      );
  } catch {
    return fail(
      503,
      "The contact form is temporarily unavailable. Please email me directly.",
    );
  }

  if (!deps.dbReady)
    return fail(
      503,
      "The contact form is temporarily unavailable. Please email me directly.",
    );

  // 6. Heuristics only flag; they never delete.
  const verdict = assessSubmission({
    honeypot: undefined,
    elapsedMs:
      typeof body.elapsedMs === "string" ? Number(body.elapsedMs) : body.elapsedMs,
    ...msg,
  });
  const fp = fingerprint(msg.email, msg.message);
  try {
    if (await deps.isDuplicate(fp)) return OK; // accidental double submit
    const flagged = verdict.flags.length > 0;
    const { id } = await deps.save(
      {
        ...msg,
        status: flagged ? "archived" : "new",
        flags: verdict.flags,
        fingerprint: fp,
        emailStatus: flagged ? "skipped" : "pending",
      },
      req.ip,
    );
    if (!flagged) {
      try {
        deps.notify(id, msg);
      } catch {} // the message is already safe in the database
    }
    return OK;
  } catch {
    return fail(
      500,
      "Something went wrong and your message wasn't saved. Please try again, or email me directly.",
    );
  }
}
