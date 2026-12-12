import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { rollupRecent } from "@/lib/analytics/rollup-db";
import { isDbConfigured } from "@/lib/db/connect";

export const dynamic = "force-dynamic";

const same = (a: string, b: string) => {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Daily rollup trigger for any scheduler (Vercel Cron, GitHub Actions, cron-job.org...):
 *   GET /api/cron/analytics?days=3   with   Authorization: Bearer <CRON_SECRET>
 * Disabled (404) until CRON_SECRET is set. Idempotent, so retries and overlapping runs are harmless.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < 16) return new NextResponse(null, { status: 404 });
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ") || !same(auth.slice(7), secret))
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isDbConfigured())
    return NextResponse.json(
      { error: "The database isn't configured." },
      { status: 503 },
    );
  const days = Number(new URL(req.url).searchParams.get("days") ?? 3);
  try {
    return NextResponse.json(
      { ok: true, dates: await rollupRecent(Number.isFinite(days) ? days : 3) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error(
      "[analytics] cron rollup failed:",
      e instanceof Error ? e.name : "error",
    );
    return NextResponse.json({ error: "Rollup failed." }, { status: 500 });
  }
}
