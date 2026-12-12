"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/connect";
import { rollupRecent } from "@/lib/analytics/rollup-db";

/** Recomputes the last `days` daily summaries from raw data. Safe to run any number of times. */
export async function runRollupNow(
  days: number,
): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  if (!isDbConfigured()) return { ok: false, message: "The database isn't configured." };
  const n = Number.isInteger(days) ? Math.min(Math.max(days, 1), 30) : 7;
  try {
    const dates = await rollupRecent(n);
    revalidatePath("/admin/analytics");
    return {
      ok: true,
      message: `Recomputed ${dates.length} day${dates.length > 1 ? "s" : ""} (${dates[0]} to ${dates[dates.length - 1]}).`,
    };
  } catch (e) {
    console.error("[admin] rollup failed:", e);
    return { ok: false, message: "Couldn't recompute the summaries." };
  }
}
