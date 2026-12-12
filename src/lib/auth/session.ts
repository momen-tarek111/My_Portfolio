import { SignJWT, jwtVerify } from "jose";
import { randomUUID } from "node:crypto";
import { type AuthConfig, getAuthConfig, SESSION_TTL_SECONDS } from "./config";

export type SessionPayload = { email: string; expiresAt: number };

export async function signSession(cfg: AuthConfig, email: string): Promise<string> {
  return new SignJWT({ email, role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("admin")
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(cfg.secret);
}

/** Verifies signature, algorithm, expiry and that the token still belongs to the configured admin. */
export async function verifySessionToken(
  token: string | undefined,
): Promise<SessionPayload | null> {
  if (!token) return null;
  const cfg = getAuthConfig();
  if (!cfg) return null;
  try {
    const { payload } = await jwtVerify(token, cfg.secret, {
      algorithms: ["HS256"],
      subject: "admin",
    });
    if (
      payload.role !== "admin" ||
      payload.email !== cfg.email ||
      typeof payload.exp !== "number"
    )
      return null;
    return { email: cfg.email, expiresAt: payload.exp * 1000 };
  } catch {
    return null;
  }
}
