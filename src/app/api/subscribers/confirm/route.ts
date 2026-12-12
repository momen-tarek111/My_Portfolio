import { after, NextResponse } from "next/server";
import { hit } from "@/lib/auth/rate-limit";
import { recordServerEvent } from "@/lib/analytics/record";
import { isDbConfigured } from "@/lib/db/connect";
import { confirmSubscription } from "@/lib/subscribers/lifecycle";
import {
  clientIp,
  originAllowed,
  readTokenRequest,
  redirectTo,
  tokenFromUrl,
} from "@/lib/subscribers/http";
import { mongoSubscriberStore } from "@/services/subscribers";

export const dynamic = "force-dynamic";

/**
 * GET never changes anything: email security scanners and link previewers open every link in a message,
 * and they would otherwise confirm sign-ups for people who never asked. It only forwards to a page with a button.
 */
export function GET(req: Request) {
  const token = tokenFromUrl(req);
  return redirectTo(
    token
      ? `/subscribe/confirm?token=${encodeURIComponent(token)}`
      : "/subscribe/result?status=invalid",
  );
}

/** POST (the button) does the confirming. */
export async function POST(req: Request) {
  const { token, isForm } = await readTokenRequest(req);
  let status: "confirmed" | "already" | "expired" | "invalid" | "problem" = "problem";

  if (originAllowed(req) && isDbConfigured()) {
    try {
      const limit = await hit("subscribe-confirm", clientIp(req), 30, 3_600_000);
      if (limit.allowed) {
        status = await confirmSubscription(mongoSubscriberStore, token);
        if (status === "confirmed")
          after(() => recordServerEvent("subscriber_signup", { path: "/" }));
      }
    } catch (e) {
      console.error(
        "[subscribers] confirm failed:",
        e instanceof Error ? e.name : "error",
      );
    }
  }

  if (isForm) return redirectTo(`/subscribe/result?status=${status}`);
  return NextResponse.json(
    { ok: status === "confirmed" || status === "already", status },
    {
      status: status === "problem" ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
