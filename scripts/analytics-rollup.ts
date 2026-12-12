/**
 * Recomputes daily analytics summaries from raw data. Idempotent.
 *   npm run analytics:rollup                  last 3 days (UTC)
 *   npm run analytics:rollup -- --days 14     last 14 days
 *   npm run analytics:rollup -- --date 2026-10-09
 */
import { connectDb, disconnectDb } from "../src/lib/db/connect";
import { rollupDay, rollupRecent } from "../src/lib/analytics/rollup-db";
import { isDateString } from "../src/lib/analytics/rollup";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
};

async function main() {
  if (!process.env.MONGODB_URI)
    throw new Error("MONGODB_URI is not set (put it in .env.local)");
  await connectDb();
  const date = arg("date");
  if (date) {
    if (!isDateString(date)) throw new Error(`Invalid --date "${date}" (use YYYY-MM-DD)`);
    const r = await rollupDay(date);
    console.log(
      `${date}: ${r.visits} visits, ${r.uniqueVisitors} unique visitors, ${r.pageViews} page views`,
    );
  } else {
    const dates = await rollupRecent(Number(arg("days") ?? 3));
    console.log(
      `Recomputed ${dates.length} day(s): ${dates[0]} to ${dates[dates.length - 1]}`,
    );
  }
}
main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
