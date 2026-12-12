/** Auth configuration. Read lazily so a missing variable disables sign-in instead of crashing the build. */
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours, absolute (no sliding refresh)
export const IS_PROD = process.env.NODE_ENV === "production";

// `__Host-` requires Secure + Path=/ + no Domain, which pins the cookie to this exact origin.
export const SESSION_COOKIE = IS_PROD ? "__Host-portfolio_admin" : "portfolio_admin";

export type AuthConfig = { secret: Uint8Array; email: string; passwordHash: string };

export function decodeHash(raw: string): string {
  // `$` in .env files is expanded by Next's loader, so hashes are stored as `b64:<base64>`.
  return raw.startsWith("b64:")
    ? Buffer.from(raw.slice(4), "base64").toString("utf8")
    : raw;
}

/** Returns null (never throws) when auth is not fully and safely configured. */
export function getAuthConfig(): AuthConfig | null {
  const secret = process.env.AUTH_SECRET;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const hashRaw = process.env.ADMIN_PASSWORD_HASH?.trim();
  if (!secret || secret.length < 32 || !email || !hashRaw) return null;
  const passwordHash = decodeHash(hashRaw);
  if (!/^\$2[aby]\$\d{2}\$.{53}$/.test(passwordHash)) return null;
  return { secret: new TextEncoder().encode(secret), email, passwordHash };
}
