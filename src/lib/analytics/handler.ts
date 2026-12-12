import { clientIpFrom } from "@/lib/http/client-ip";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { isAdminSession } from "./admin";
import { makeAllow } from "./limit";
import { MAX_BODY_BYTES, processAnalytics } from "./process";
import { retentionDays } from "./retention";
import { mongoStore } from "./store";

const allow = makeAllow(120);
void connectDb;

const clientIp = (req: Request) => clientIpFrom(req.headers);

/** Shared by POST /api/analytics/pageview and /event. Always answers with an empty body: beacons never read it. */
export async function handleAnalytics(
  req: Request,
  kind: "pageview" | "event",
): Promise<Response> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  const reply =
    declared > MAX_BODY_BYTES
      ? { status: 413, headers: { "X-Analytics": "too-large" } }
      : await processAnalytics(
          {
            kind,
            origin: req.headers.get("origin"),
            host: req.headers.get("host"),
            userAgent: req.headers.get("user-agent"),
            rawBody: await req.text(),
            ip: clientIp(req),
          },
          {
            enabled: isDbConfigured(),
            isAdmin: isAdminSession,
            allow,
            now: () => new Date(),
            retentionDays: retentionDays(),
            store: mongoStore,
          },
        );
  return new Response(null, {
    status: reply.status,
    headers: { ...reply.headers, "Cache-Control": "no-store" },
  });
}
