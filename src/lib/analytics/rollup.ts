/**
 * Daily aggregation. Pure: raw documents in, one summary out, so it is deterministic, idempotent and testable.
 * Dates are UTC days ("2026-10-09"). Sessions belong to the day they started; page views and events to the day they happened.
 */
export type RawSession = {
  sid?: string;
  vid?: string;
  firstSeen: Date;
  lastSeen: Date;
  pageViews?: number;
  events?: number;
  returning?: boolean;
  source?: string;
  refHost?: string | null;
  device?: string;
  browser?: string;
};
export type RawPageView = { path?: string; vid?: string; durationMs?: number };
export type RawEvent = { name?: string; project?: string | null };

export type Count = { key: string; count: number };
export type DailyRollup = {
  date: string;
  visits: number;
  uniqueVisitors: number;
  newVisitors: number;
  returningVisitors: number;
  pageViews: number;
  bounces: number;
  totalSessionMs: number;
  totalPageMs: number;
  timedPageViews: number;
  pages: {
    path: string;
    views: number;
    uniqueVisitors: number;
    totalMs: number;
    timed: number;
  }[];
  sources: Count[];
  referrers: Count[];
  devices: Count[];
  browsers: Count[];
  events: Count[];
  projects: { slug: string; views: number; githubClicks: number; liveClicks: number }[];
};

const TOP = 50;
const bump = (m: Map<string, number>, k: string | undefined | null, by = 1) =>
  k && m.set(k, (m.get(k) ?? 0) + by);
const ranked = (m: Map<string, number>): Count[] =>
  [...m]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, TOP);

export const dayRange = (date: string): { start: Date; end: Date } => {
  const start = new Date(`${date}T00:00:00.000Z`);
  return { start, end: new Date(start.getTime() + 86_400_000) };
};
export const isDateString = (s: unknown): s is string =>
  typeof s === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(new Date(`${s}T00:00:00Z`).getTime()) &&
  new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

export function computeDailyRollup(
  date: string,
  sessions: RawSession[],
  pageViews: RawPageView[],
  events: RawEvent[],
): DailyRollup {
  const validSessions = sessions.filter(
    (s) => s.vid && s.firstSeen instanceof Date && s.lastSeen instanceof Date,
  );
  const visitors = new Set<string>(),
    returning = new Set<string>();
  const sources = new Map<string, number>(),
    refs = new Map<string, number>(),
    devices = new Map<string, number>(),
    browsers = new Map<string, number>();
  let bounces = 0,
    totalSessionMs = 0;
  for (const s of validSessions) {
    visitors.add(s.vid!);
    if (s.returning) returning.add(s.vid!);
    bump(sources, s.source ?? "Direct");
    bump(refs, s.refHost);
    bump(devices, s.device ?? "desktop");
    bump(browsers, s.browser ?? "Other");
    if ((s.pageViews ?? 0) <= 1 && (s.events ?? 0) === 0) bounces++;
    totalSessionMs += Math.max(0, s.lastSeen.getTime() - s.firstSeen.getTime());
  }

  const byPath = new Map<
    string,
    { views: number; vids: Set<string>; totalMs: number; timed: number }
  >();
  let totalPageMs = 0,
    timedPageViews = 0,
    views = 0;
  for (const pv of pageViews) {
    if (!pv.path) continue;
    views++;
    const e = byPath.get(pv.path) ?? {
      views: 0,
      vids: new Set<string>(),
      totalMs: 0,
      timed: 0,
    };
    e.views++;
    if (pv.vid) e.vids.add(pv.vid);
    if (typeof pv.durationMs === "number" && pv.durationMs > 0) {
      e.totalMs += pv.durationMs;
      e.timed++;
      totalPageMs += pv.durationMs;
      timedPageViews++;
    }
    byPath.set(pv.path, e);
  }

  const eventCounts = new Map<string, number>();
  const projects = new Map<
    string,
    { views: number; githubClicks: number; liveClicks: number }
  >();
  const proj = (slug: string) =>
    projects.get(slug) ??
    projects.set(slug, { views: 0, githubClicks: 0, liveClicks: 0 }).get(slug)!;
  for (const [path, e] of byPath) {
    const m = /^\/projects\/([a-z0-9-]+)$/.exec(path);
    if (m) proj(m[1]).views = e.views;
  }
  for (const ev of events) {
    if (!ev.name) continue;
    bump(eventCounts, ev.name);
    if (ev.project && ev.name === "project_github_click") proj(ev.project).githubClicks++;
    if (ev.project && ev.name === "project_live_click") proj(ev.project).liveClicks++;
  }

  return {
    date,
    visits: validSessions.length,
    uniqueVisitors: visitors.size,
    returningVisitors: returning.size,
    newVisitors: visitors.size - returning.size,
    pageViews: views,
    bounces,
    totalSessionMs,
    totalPageMs,
    timedPageViews,
    pages: [...byPath]
      .map(([path, e]) => ({
        path,
        views: e.views,
        uniqueVisitors: e.vids.size,
        totalMs: e.totalMs,
        timed: e.timed,
      }))
      .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path))
      .slice(0, TOP),
    sources: ranked(sources),
    referrers: ranked(refs),
    devices: ranked(devices),
    browsers: ranked(browsers),
    events: ranked(eventCounts),
    projects: [...projects]
      .map(([slug, p]) => ({ slug, ...p }))
      .sort((a, b) => b.views - a.views || a.slug.localeCompare(b.slug))
      .slice(0, TOP),
  };
}
