"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientIpFrom } from "@/lib/http/client-ip";
import { getAuthConfig } from "./config";
import { endSession, startSession } from "./dal";
import { verifyAdminCredentials } from "./password";
import { hit, reset } from "./rate-limit";
import { safeAdminPath } from "./safe-redirect";

export type LoginState = { error?: string };

const IP_LIMIT = { limit: 5, windowMs: 15 * 60_000 };
const GLOBAL_LIMIT = { limit: 30, windowMs: 60 * 60_000 };

const credentials = z.object({
  email: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
});

async function clientIp(): Promise<string> {
  return clientIpFrom(await headers());
}

const wait = (sec: number) =>
  `Too many attempts. Try again in ${Math.ceil(sec / 60)} minute${sec > 90 ? "s" : ""}.`;

export async function loginAction(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  if (!getAuthConfig())
    return { error: "Admin sign-in isn't configured on this server." };

  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Enter your email and password." };

  const ip = await clientIp();
  try {
    const perIp = await hit("login-ip", ip, IP_LIMIT.limit, IP_LIMIT.windowMs);
    if (!perIp.allowed) return { error: wait(perIp.retryAfterSec) };
    const global = await hit(
      "login-all",
      "all",
      GLOBAL_LIMIT.limit,
      GLOBAL_LIMIT.windowMs,
    );
    if (!global.allowed) return { error: wait(global.retryAfterSec) };
  } catch {
    return { error: "Sign-in is temporarily unavailable. Try again shortly." }; // fail closed
  }

  const ok = await verifyAdminCredentials(parsed.data.email, parsed.data.password);
  if (!ok) return { error: "Invalid email or password." };

  await reset("login-ip", ip, IP_LIMIT.windowMs).catch(() => {});
  await startSession();
  redirect(safeAdminPath(formData.get("next")));
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/admin/login");
}
