import { createHash, createHmac, randomBytes } from "node:crypto";

/**
 * Tokens are never stored in plain text.
 * - Confirmation token: 32 random bytes, only its SHA-256 is stored.
 * - Unsubscribe token: HMAC(secret, email). It can be re-created for every email we send without storing it,
 *   and only its SHA-256 is stored, so a database leak does not give anyone working unsubscribe links.
 */
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/; // 32 bytes as base64url
export const isTokenShape = (t: unknown): t is string =>
  typeof t === "string" && TOKEN_RE.test(t);

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export const unsubscribeToken = (email: string, secret: string) =>
  createHmac("sha256", secret)
    .update(`unsubscribe:${email.toLowerCase()}`)
    .digest("base64url");

/** SUBSCRIBER_SECRET if set, otherwise AUTH_SECRET. Null (feature unavailable) when neither is long enough. */
export function tokenSecret(env: Record<string, string | undefined> = process.env) {
  const s = (env.SUBSCRIBER_SECRET || env.AUTH_SECRET || "").trim();
  return s.length >= 16 ? s : null;
}
