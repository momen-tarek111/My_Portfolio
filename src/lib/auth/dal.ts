import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { IS_PROD, SESSION_COOKIE, SESSION_TTL_SECONDS, getAuthConfig } from "./config";
import { type SessionPayload, signSession, verifySessionToken } from "./session";

/** Current admin session, or null. Memoized per request. */
export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
});

/** Server-side authorization gate: call at the top of every admin page, action and route. */
export async function requireAdmin(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return session;
}

export async function startSession(): Promise<void> {
  const cfg = getAuthConfig();
  if (!cfg) throw new Error("Auth is not configured");
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await signSession(cfg, cfg.email), {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: IS_PROD,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
