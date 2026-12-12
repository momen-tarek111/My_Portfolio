import { after, NextResponse } from "next/server";
import { hit } from "@/lib/auth/rate-limit";
import { isDbConfigured } from "@/lib/db/connect";
import { clientIp, redirectTo } from "@/lib/subscribers/http";
import { MAX_BODY_BYTES, processSignup } from "@/lib/subscribers/process";
import { tokenSecret } from "@/lib/subscribers/tokens";
import { registerSubscriber, sendConfirmationEmail } from "@/services/subscribers";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const contentType = req.headers.get("content-type");
  const isForm = !!contentType?.includes("application/x-www-form-urlencoded");
  const declared = Number(req.headers.get("content-length") ?? 0);
  const reply =
    declared > MAX_BODY_BYTES
      ? {
          status: 413,
          body: { ok: false, error: "That request is too large." },
          headers: undefined,
        }
      : await processSignup(
          {
            origin: req.headers.get("origin"),
            host: req.headers.get("host"),
            contentType,
            rawBody: await req.text(),
            ip: clientIp(req),
          },
          {
            ready: isDbConfigured() && tokenSecret() !== null,
            rateLimit: hit,
            register: registerSubscriber,
            // Runs after the response is sent, so the visitor never waits on (or learns about) the email provider.
            sendConfirmation: (email, token) =>
              after(() => sendConfirmationEmail(email, token)),
          },
        );

  if (isForm)
    // No-JS fallback: browsers can't show JSON, so send them to a static page.
    return redirectTo(
      reply.status === 200
        ? "/subscribe/result?status=check"
        : "/subscribe/result?status=problem",
    );
  return NextResponse.json(reply.body, {
    status: reply.status,
    headers: { "Cache-Control": "no-store", ...reply.headers },
  });
}
