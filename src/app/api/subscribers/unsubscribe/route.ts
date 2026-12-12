import { NextResponse } from "next/server";
import { hit } from "@/lib/auth/rate-limit";
import { isDbConfigured } from "@/lib/db/connect";
import { unsubscribeByToken } from "@/lib/subscribers/lifecycle";
import {
  clientIp,
  originAllowed,
  readTokenRequest,
  redirectTo,
  tokenFromUrl,
} from "@/lib/subscribers/http";
import { mongoSubscriberStore } from "@/services/subscribers";

export const dynamic = "force-dynamic";

/** GET only forwards to a confirmation page (see the confirm route): scanners must not unsubscribe people. */
export function GET(req: Request) {
  const token = tokenFromUrl(req);
  return redirectTo(
    token
      ? `/subscribe/unsubscribe?token=${encodeURIComponent(token)}`
      : "/subscribe/result?status=invalid",
  );
}

/**
 * POST removes the subscriber. Used by the button on the page and by mail apps' "Unsubscribe" button
 * (RFC 8058 one-click: a POST with `List-Unsubscribe=One-Click` to the link in the List-Unsubscribe header).
 */
export async function POST(req: Request) {
  const { token, oneClick, isForm } = await readTokenRequest(req);
  let status: "unsubscribed" | "invalid" | "problem" = "problem";

  if (originAllowed(req) && isDbConfigured()) {
    try {
      const limit = await hit("subscribe-unsub", clientIp(req), 30, 3_600_000);
      if (limit.allowed)
        status =
          (await unsubscribeByToken(mongoSubscriberStore, token)) === "removed"
            ? "unsubscribed"
            : "invalid";
    } catch (e) {
      console.error(
        "[subscribers] unsubscribe failed:",
        e instanceof Error ? e.name : "error",
      );
    }
  }

  if (oneClick)
    return new Response(status === "unsubscribed" ? "Unsubscribed" : "Not found", {
      status: status === "unsubscribed" ? 200 : status === "invalid" ? 404 : 503,
      headers: { "Cache-Control": "no-store" },
    });
  if (isForm) return redirectTo(`/subscribe/result?status=${status}`);
  return NextResponse.json(
    { ok: status === "unsubscribed", status },
    {
      status: status === "problem" ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
