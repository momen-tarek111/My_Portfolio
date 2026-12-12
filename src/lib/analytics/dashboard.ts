import { type Count, type DailyRollup, isDateString } from "./rollup";

/** Pure dashboard logic: ranges, merging daily summaries, series, deltas and formatting. All dates are UTC "YYYY-MM-DD". */
export const PRESETS = ["today", "7d", "30d", "90d", "all", "custom"] as const;
export type Preset = (typeof PRESETS)[number];
export type Range = { key: Preset; from: string; to: string; days: number };

const DAY = 86_400_000;
export const toDate = (s: string) => new Date(`${s}T00:00:00.000Z`);
export const fmtDate = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) =>
  fmtDate(new Date(toDate(s).getTime() + n * DAY));
export const diffDays = (a: string, b: string) =>
  Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);
export const datesBetween = (from: string, to: string): string[] =>
  Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));

export const MAX_CUSTOM_DAYS = 366;

export type RangeResolution = { range: Range; notice?: string };

/** Turns URL params into a safe range. Anything invalid falls back to the last 30 days (with a notice for custom ranges). */
export function resolveRange(
  p: { range?: string; from?: string; to?: string },
  now: Date,
  firstDate?: string,
): RangeResolution {
  const today = fmtDate(now);
  const mk = (key: Preset, from: string, to: string): Range => ({
    key,
    from,
    to,
    days: diffDays(from, to) + 1,
  });
  switch (p.range) {
    case "today":
      return { range: mk("today", today, today) };
    case "7d":
      return { range: mk("7d", addDays(today, -6), today) };
    case "90d":
      return { range: mk("90d", addDays(today, -89), today) };
    case "all": {
      const from =
        firstDate && isDateString(firstDate) && firstDate <= today
          ? firstDate
          : addDays(today, -29);
      return { range: mk("all", from, today) };
    }
    case "custom": {
      if (!isDateString(p.from) || !isDateString(p.to))
        return {
          range: mk("30d", addDays(today, -29), today),
          notice: "That date range wasn't valid, so the last 30 days are shown.",
        };
      let [from, to] = p.from <= p.to ? [p.from, p.to] : [p.to, p.from];
      if (from > today)
        return {
          range: mk("30d", addDays(today, -29), today),
          notice: "That range is in the future, so the last 30 days are shown.",
        };
      if (to > today) to = today;
      let notice: string | undefined;
      if (diffDays(from, to) + 1 > MAX_CUSTOM_DAYS) {
        from = addDays(to, -(MAX_CUSTOM_DAYS - 1));
        notice = `Ranges are limited to ${MAX_CUSTOM_DAYS} days, so the most recent ${MAX_CUSTOM_DAYS} are shown.`;
      }
      return { range: mk("custom", from, to), notice };
    }
    default:
      return { range: mk("30d", addDays(today, -29), today) };
  }
}

/** The equally long period immediately before `r`. All-time has no previous period. */
export function previousRange(r: Range): Range | null {
  if (r.key === "all") return null;
  const to = addDays(r.from, -1);
  return { key: "custom", from: addDays(to, -(r.days - 1)), to, days: r.days };
}

export type PageStat = {
  path: string;
  views: number;
  visitors: number;
  avgMs: number | null;
};
export type ProjectStat = {
  slug: string;
  views: number;
  githubClicks: number;
  liveClicks: number;
};
export type RangeSummary = {
  days: number;
  visits: number;
  uniqueVisitorsSum: number;
  pageViews: number;
  bounces: number;
  totalSessionMs: number;
  totalPageMs: number;
  timedPageViews: number;
  pages: PageStat[];
  sources: Count[];
  referrers: Count[];
  devices: Count[];
  browsers: Count[];
  events: Record<string, number>;
  projects: ProjectStat[];
  avgSessionMs: number | null;
  bounceRate: number | null;
  avgPageMs: number | null;
};

const TOP = 20;
const sumInto = (m: Map<string, number>, list: Count[]) => {
  for (const { key, count } of list) m.set(key, (m.get(key) ?? 0) + count);
};
const rank = (m: Map<string, number>, n = TOP): Count[] =>
  [...m]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
    .slice(0, n);
const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

export function mergeRollups(list: DailyRollup[]): RangeSummary {
  const src = new Map<string, number>(),
    ref = new Map<string, number>(),
    dev = new Map<string, number>(),
    br = new Map<string, number>(),
    ev = new Map<string, number>();
  const pages = new Map<
    string,
    { views: number; visitors: number; totalMs: number; timed: number }
  >();
  const projects = new Map<string, ProjectStat>();
  const t = {
    visits: 0,
    uniqueVisitorsSum: 0,
    pageViews: 0,
    bounces: 0,
    totalSessionMs: 0,
    totalPageMs: 0,
    timedPageViews: 0,
  };
  for (const r of list) {
    t.visits += r.visits;
    t.uniqueVisitorsSum += r.uniqueVisitors;
    t.pageViews += r.pageViews;
    t.bounces += r.bounces;
    t.totalSessionMs += r.totalSessionMs;
    t.totalPageMs += r.totalPageMs;
    t.timedPageViews += r.timedPageViews;
    sumInto(src, r.sources);
    sumInto(ref, r.referrers);
    sumInto(dev, r.devices);
    sumInto(br, r.browsers);
    sumInto(ev, r.events);
    for (const p of r.pages) {
      const e = pages.get(p.path) ?? { views: 0, visitors: 0, totalMs: 0, timed: 0 };
      e.views += p.views;
      e.visitors += p.uniqueVisitors;
      e.totalMs += p.totalMs;
      e.timed += p.timed;
      pages.set(p.path, e);
    }
    for (const p of r.projects) {
      const e = projects.get(p.slug) ?? {
        slug: p.slug,
        views: 0,
        githubClicks: 0,
        liveClicks: 0,
      };
      e.views += p.views;
      e.githubClicks += p.githubClicks;
      e.liveClicks += p.liveClicks;
      projects.set(p.slug, e);
    }
  }
  return {
    days: list.length,
    ...t,
    pages: [...pages]
      .map(([path, e]) => ({
        path,
        views: e.views,
        visitors: e.visitors,
        avgMs: e.timed > 0 ? e.totalMs / e.timed : null,
      }))
      .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path))
      .slice(0, TOP),
    sources: rank(src),
    referrers: rank(ref),
    devices: rank(dev),
    browsers: rank(br),
    events: Object.fromEntries([...ev].sort(([a], [b]) => a.localeCompare(b))),
    projects: [...projects.values()]
      .sort((a, b) => b.views - a.views || a.slug.localeCompare(b.slug))
      .slice(0, TOP),
    avgSessionMs: t.visits > 0 ? t.totalSessionMs / t.visits : null,
    bounceRate: ratio(t.bounces, t.visits),
    avgPageMs: t.timedPageViews > 0 ? t.totalPageMs / t.timedPageViews : null,
  };
}

export type DayPoint = {
  date: string;
  visits: number;
  uniqueVisitors: number;
  pageViews: number;
  avgSessionMs: number;
};

/** One point per day in the range, zero-filled, so a quiet day shows as a dip instead of vanishing. */
export function buildSeries(
  from: string,
  to: string,
  byDate: Map<string, DailyRollup>,
): DayPoint[] {
  return datesBetween(from, to).map((date) => {
    const r = byDate.get(date);
    return {
      date,
      visits: r?.visits ?? 0,
      uniqueVisitors: r?.uniqueVisitors ?? 0,
      pageViews: r?.pageViews ?? 0,
      avgSessionMs: r && r.visits > 0 ? r.totalSessionMs / r.visits : 0,
    };
  });
}

/** Percentage change versus a previous value; null when there is nothing to compare with. */
export function pctChange(
  current: number | null,
  previous: number | null,
): number | null {
  if (
    current === null ||
    previous === null ||
    previous === 0 ||
    !Number.isFinite(current) ||
    !Number.isFinite(previous)
  )
    return null;
  return ((current - previous) / previous) * 100;
}

export function formatDuration(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 1000) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
  return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
}

export function formatCompact(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}M`;
  if (a >= 10_000) return `${Math.round(n / 1000)}k`;
  if (a >= 1000) return `${+(n / 1000).toFixed(1)}k`;
  return String(Math.round(n * 10) / 10);
}

export const formatPercent = (r: number | null, digits = 0) =>
  r === null || !Number.isFinite(r) ? "—" : `${(r * 100).toFixed(digits)}%`;
export const eventCount = (s: RangeSummary, name: string) => s.events[name] ?? 0;

export type PeriodCard = {
  label: string;
  visits: number;
  uniqueVisitors: number;
  uniqueApprox: boolean;
  pageViews: number;
};
export type SummaryWithUniques = RangeSummary & {
  uniqueVisitors: number;
  uniqueApprox: boolean;
};
export type DashboardData = {
  generatedAt: string;
  range: Range;
  notice?: string;
  periods: PeriodCard[]; // Today, 7 days, 30 days, All time
  current: SummaryWithUniques;
  previous: SummaryWithUniques | null;
  series: DayPoint[];
  missingDays: string[]; // days in the range with neither a stored summary nor live data
  liveDays: string[]; // days computed live from raw data (today, or not yet summarized)
  projectTitles: Record<string, string>;
};

/** 1-2-5 axis scale: the smallest "nice" maximum that fits the data, with `ticks` even steps. */
export function niceScale(max: number, ticks = 4): { max: number; step: number } {
  if (!Number.isFinite(max) || max <= 0) return { max: ticks, step: 1 };
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  return { max: Math.ceil(max / step) * step, step };
}

/** The last `days` UTC dates ending today, oldest first. */
export const lastDates = (days: number, now: Date): string[] => {
  const today = fmtDate(now);
  return Array.from({ length: days }, (_, i) => addDays(today, -(days - 1 - i)));
};

/** Days to compute live from raw data: today (still changing) and any recent day with no stored summary. */
export const liveTargets = (
  now: Date,
  windowDays: number,
  stored: ReadonlySet<string>,
): string[] => {
  const today = fmtDate(now);
  return lastDates(windowDays, now).filter((d) => d === today || !stored.has(d));
};

/**
 * Unique visitors are exact (distinct ids over raw sessions) only while raw data covers the whole period.
 * If the period includes summarized days older than the earliest raw session, the daily counts are summed instead (approximate).
 */
export function uniquesAreApproximate(i: {
  from: string;
  to: string;
  earliestRaw?: string;
  days: ReadonlyMap<string, { visits: number }>;
  sum: number;
}): boolean {
  if (i.earliestRaw === undefined) return i.sum > 0; // summaries exist but no raw sessions at all
  if (i.from >= i.earliestRaw) return false;
  for (const [d, r] of i.days)
    if (d >= i.from && d <= i.to && d < i.earliestRaw && r.visits > 0) return true;
  return false;
}

/** Days with no data at all: after collection began, with neither a summary nor recoverable raw data. */
export const missingDaysIn = (
  from: string,
  to: string,
  firstData: string | undefined,
  available: ReadonlySet<string>,
): string[] =>
  firstData
    ? datesBetween(from, to).filter((d) => d >= firstData && !available.has(d))
    : [];
