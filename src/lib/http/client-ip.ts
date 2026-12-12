/**
 * Best-effort client IP for rate limiting. Never trust the leftmost X-Forwarded-For entry: a client can send its own
 * header, and proxies append to it, so the leftmost value is attacker-controlled and would let anyone dodge per-IP
 * limits by rotating a fake value. Preference order:
 *   1. x-vercel-forwarded-for / x-real-ip: set by the hosting platform itself (overwriting anything the client sent)
 *   2. the RIGHTMOST x-forwarded-for entry: the one added by the nearest proxy
 * Returns "unknown" when nothing is present (all such requests then share one bucket, which fails safe).
 */
type HeaderGetter = { get(name: string): string | null };

const looksLikeIp = (v: string) => v.length <= 45 && /^[0-9a-fA-F:.]+$/.test(v);

export function clientIpFrom(h: HeaderGetter): string {
  for (const name of ["x-vercel-forwarded-for", "x-real-ip"]) {
    const v = h.get(name)?.split(",")[0]?.trim();
    if (v && looksLikeIp(v)) return v;
  }
  const parts = h.get("x-forwarded-for")?.split(",").map((s) => s.trim()).filter(Boolean) ?? [];
  const last = parts[parts.length - 1];
  return last && looksLikeIp(last) ? last : "unknown";
}
