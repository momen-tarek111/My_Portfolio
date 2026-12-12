/** Best-effort per-instance limiter for the public analytics endpoints (the cap per session in the database is the hard limit). */
const WINDOW_MS = 60_000;
const hits = new Map<string, { n: number; reset: number }>();

export function makeAllow(limit = 120, now: () => number = Date.now) {
  return (ip: string): boolean => {
    const t = now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset <= t) hits.delete(k);
    const e = hits.get(ip);
    if (!e || e.reset <= t) {
      hits.set(ip, { n: 1, reset: t + WINDOW_MS });
      return true;
    }
    e.n += 1;
    return e.n <= limit;
  };
}
