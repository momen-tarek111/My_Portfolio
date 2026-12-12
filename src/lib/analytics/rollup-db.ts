import { connectDb } from "@/lib/db/connect";
import { DailyModel, EventModel, PageViewModel, SessionModel } from "@/models/analytics";
import { lastDates } from "./dashboard";
import {
  type DailyRollup,
  computeDailyRollup,
  dayRange,
  isDateString,
  type RawEvent,
  type RawPageView,
  type RawSession,
} from "./rollup";

const CAP = 200_000; // per collection per day; far above a portfolio's traffic, a guard against runaway memory

export const recentDates = (days: number, today = new Date()): string[] =>
  lastDates(days, today);

/** Computes one day's summary from raw data without saving it (the dashboard uses this for today and unsummarized days). */
export async function computeDay(date: string): Promise<DailyRollup> {
  if (!isDateString(date)) throw new Error(`Invalid date: ${date}`);
  await connectDb();
  const { start, end } = dayRange(date);
  const range = { $gte: start, $lt: end };
  const [sessions, views, events] = await Promise.all([
    SessionModel.find({ firstSeen: range })
      .select(
        "vid firstSeen lastSeen pageViews events returning source refHost device browser",
      )
      .limit(CAP)
      .lean(),
    PageViewModel.find({ createdAt: range })
      .select("path vid durationMs")
      .limit(CAP)
      .lean(),
    EventModel.find({ createdAt: range }).select("name project").limit(CAP).lean(),
  ]);
  if (sessions.length >= CAP || views.length >= CAP || events.length >= CAP)
    console.warn(
      `[analytics] ${date}: hit the ${CAP} document cap; the rollup is partial`,
    );
  return computeDailyRollup(
    date,
    sessions as unknown as RawSession[],
    views as unknown as RawPageView[],
    events as unknown as RawEvent[],
  );
}

export async function rollupDay(date: string): Promise<DailyRollup> {
  const rollup = await computeDay(date);
  await DailyModel.updateOne(
    { date },
    { $set: { rollup, computedAt: new Date() } },
    { upsert: true },
  );
  return rollup;
}

/** Idempotent: recomputes each day from raw data. Run daily (and it is safe to run more often). */
export async function rollupRecent(days = 3): Promise<string[]> {
  const dates = recentDates(Math.min(Math.max(Math.trunc(days) || 1, 1), 60));
  for (const d of dates) await rollupDay(d);
  return dates;
}
