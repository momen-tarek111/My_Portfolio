import { NextResponse } from "next/server";
import { resolveAvailability } from "@/lib/availability";
import { getSiteSettings } from "@/services";

export const revalidate = 60;

/**
 * Public, read-only, tiny: the current availability, for client-side consumers such as the Phase 15 boot sequence.
 * Exposes nothing beyond what the badges already show. `status: null` means "nothing to show".
 */
export async function GET() {
  try {
    const a = resolveAvailability(await getSiteSettings());
    return NextResponse.json(
      a
        ? { status: a.status, label: a.label, updatedAt: a.updatedAt ?? null }
        : { status: null, label: null, updatedAt: null },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch {
    return NextResponse.json(
      { status: null, label: null, updatedAt: null },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
