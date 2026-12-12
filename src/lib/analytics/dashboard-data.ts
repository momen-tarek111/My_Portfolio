import "server-only";
import { connectDb } from "@/lib/db/connect";
import { DailyModel, SessionModel } from "@/models/analytics";
import { ProjectModel } from "@/models/project";
import {
  type DashboardData,
  type PeriodCard,
  type SummaryWithUniques,
  addDays,
  buildSeries,
  datesBetween,
  fmtDate,
  liveTargets,
  mergeRollups,
  missingDaysIn,
  previousRange,
  resolveRange,
  uniquesAreApproximate,
} from "./dashboard";
import type { DailyRollup } from "./rollup";
import { computeDay } from "./rollup-db";

const LIVE_WINDOW_DAYS = 35; // today plus any recent day that has no stored summary is computed straight from raw data

/** Loads everything the dashboard shows in one pass. Read-only: nothing is written. */
export async function loadDashboard(
  params: { range?: string; from?: string; to?: string },
  now = new Date(),
): Promise<DashboardData> {
  await connectDb();
  const today = fmtDate(now);

  const [stored, earliest, projects] = await Promise.all([
    DailyModel.find().select("date rollup").sort({ date: 1 }).lean(),
    SessionModel.findOne().sort({ firstSeen: 1 }).select("firstSeen").lean(),
    ProjectModel.find().select("slug title").lean(),
  ]);
  const byDate = new Map<string, DailyRollup>(
    stored.map((d) => [d.date, d.rollup as DailyRollup]),
  );
  const earliestRaw = earliest ? fmtDate(earliest.firstSeen) : undefined;
  const firstData = [
    stored.find((d) => (d.rollup as DailyRollup).visits > 0)?.date,
    earliestRaw,
  ]
    .filter(Boolean)
    .sort()[0];

  // Live days: today always (it is still changing) and any recent day the scheduled job hasn't summarized yet.
  const liveDays: string[] = [];
  await Promise.all(
    liveTargets(now, LIVE_WINDOW_DAYS, new Set(byDate.keys())).map(async (d) => {
      const r = await computeDay(d);
      byDate.set(d, r);
      if (
        d === today ||
        r.visits > 0 ||
        r.pageViews > 0 ||
        Object.keys(r.events).length > 0
      )
        liveDays.push(d);
    }),
  );
  liveDays.sort();

  const { range, notice } = resolveRange(params, now, firstData);
  const prev = previousRange(range);
  const pick = (from: string, to: string) =>
    datesBetween(from, to)
      .map((d) => byDate.get(d))
      .filter((r): r is DailyRollup => Boolean(r));

  // Unique visitors are exact (distinct ids over raw sessions) while raw data covers the period; otherwise daily counts are summed.
  const uniques = async (
    from: string,
    to: string,
    fallback: number,
  ): Promise<{ value: number; approx: boolean }> => {
    if (uniquesAreApproximate({ from, to, earliestRaw, days: byDate, sum: fallback }))
      return { value: fallback, approx: true };
    const ids = await SessionModel.distinct("vid", {
      firstSeen: {
        $gte: new Date(`${from}T00:00:00Z`),
        $lt: new Date(`${addDays(to, 1)}T00:00:00Z`),
      },
    });
    return { value: ids.length, approx: false };
  };
  const summarize = async (from: string, to: string): Promise<SummaryWithUniques> => {
    const s = mergeRollups(pick(from, to));
    const u = await uniques(from, to, s.uniqueVisitorsSum);
    return { ...s, uniqueVisitors: u.value, uniqueApprox: u.approx };
  };

  const allFrom = firstData && firstData <= today ? firstData : today;
  const periodDefs: [string, string, string][] = [
    ["Today", today, today],
    ["Last 7 days", addDays(today, -6), today],
    ["Last 30 days", addDays(today, -29), today],
    ["All time", allFrom, today],
  ];
  const [current, previous, ...periodSummaries] = await Promise.all([
    summarize(range.from, range.to),
    prev ? summarize(prev.from, prev.to) : Promise.resolve(null),
    ...periodDefs.map(([, f, t]) => summarize(f, t)),
  ]);
  const periods: PeriodCard[] = periodDefs.map(([label], i) => ({
    label,
    visits: periodSummaries[i].visits,
    uniqueVisitors: periodSummaries[i].uniqueVisitors,
    uniqueApprox: periodSummaries[i].uniqueApprox,
    pageViews: periodSummaries[i].pageViews,
  }));

  // Days that genuinely have no data: after the site started collecting, with neither a summary nor recoverable raw data.
  const missingDays = missingDaysIn(
    range.from,
    range.to,
    firstData,
    new Set(byDate.keys()),
  );

  return {
    generatedAt: now.toISOString(),
    range,
    notice,
    periods,
    current,
    previous,
    series: buildSeries(range.from, range.to, byDate),
    missingDays,
    liveDays: liveDays.filter((d) => d >= range.from && d <= range.to),
    projectTitles: Object.fromEntries(projects.map((p) => [p.slug, p.title])),
  };
}
