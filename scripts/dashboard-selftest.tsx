/** Offline checks for the analytics dashboard (ranges, merging, charts, rendering). Run: npm run test:dashboard */
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { AnalyticsDashboard } from "../src/components/admin/analytics-dashboard";
import { BarList, TimeSeriesChart } from "../src/components/admin/charts";
import {
  type DashboardData,
  MAX_CUSTOM_DAYS,
  addDays,
  buildSeries,
  datesBetween,
  diffDays,
  formatCompact,
  formatDuration,
  formatPercent,
  lastDates,
  liveTargets,
  mergeRollups,
  missingDaysIn,
  niceScale,
  pctChange,
  previousRange,
  resolveRange,
  uniquesAreApproximate,
} from "../src/lib/analytics/dashboard";
import { type DailyRollup, computeDailyRollup } from "../src/lib/analytics/rollup";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  ", name);
};
const NOW = new Date("2026-10-09T15:30:00Z");

console.log("Date ranges");
t("presets are inclusive, end today, and have the right length", () => {
  const r = (range: string) => resolveRange({ range }, NOW).range;
  assert.deepEqual(
    [r("today").from, r("today").to, r("today").days],
    ["2026-10-09", "2026-10-09", 1],
  );
  assert.deepEqual([r("7d").from, r("7d").days], ["2026-10-03", 7]);
  assert.deepEqual([r("30d").from, r("30d").days], ["2026-09-10", 30]);
  assert.deepEqual([r("90d").from, r("90d").days], ["2026-07-12", 90]);
  for (const k of ["today", "7d", "30d", "90d"]) assert.equal(r(k).to, "2026-10-09");
});
t("no or unknown preset falls back to 30 days, silently", () => {
  for (const p of [
    undefined,
    "",
    "weekly",
    "ALL",
    "7D",
    "__proto__",
    "1; DROP",
    "x".repeat(5000),
  ]) {
    const x = resolveRange({ range: p }, NOW);
    assert.equal(x.range.key, "30d", String(p));
    assert.equal(x.notice, undefined);
  }
});
t(
  "all-time starts at the first data day; a bad or future first day falls back to 30 days",
  () => {
    assert.equal(
      resolveRange({ range: "all" }, NOW, "2026-08-01").range.from,
      "2026-08-01",
    );
    assert.equal(resolveRange({ range: "all" }, NOW, undefined).range.from, "2026-09-10");
    assert.equal(
      resolveRange({ range: "all" }, NOW, "2027-01-01").range.from,
      "2026-09-10",
    );
    assert.equal(
      resolveRange({ range: "all" }, NOW, "not-a-date").range.from,
      "2026-09-10",
    );
    assert.equal(resolveRange({ range: "all" }, NOW, "2026-10-09").range.days, 1);
  },
);
t(
  "custom ranges: valid, swapped, clamped to today, and rejected when malformed or in the future",
  () => {
    assert.deepEqual(
      resolveRange({ range: "custom", from: "2026-09-01", to: "2026-09-15" }, NOW).range,
      { key: "custom", from: "2026-09-01", to: "2026-09-15", days: 15 },
    );
    assert.deepEqual(
      resolveRange({ range: "custom", from: "2026-09-15", to: "2026-09-01" }, NOW).range
        .from,
      "2026-09-01",
    );
    const future = resolveRange(
      { range: "custom", from: "2026-10-01", to: "2026-12-31" },
      NOW,
    );
    assert.equal(future.range.to, "2026-10-09");
    assert.equal(future.range.from, "2026-10-01");
    for (const [from, to] of [
      ["2026-02-30", "2026-03-01"],
      ["x", "y"],
      [undefined, "2026-09-01"],
      ["2026-09-01", undefined],
      ["../etc", "' OR 1=1"],
      ["2026-9-1", "2026-9-2"],
      ["2026-09-01T00:00:00Z", "2026-09-02"],
    ]) {
      const x = resolveRange({ range: "custom", from, to } as never, NOW);
      assert.equal(x.range.key, "30d", `${from}/${to}`);
      assert.ok(x.notice, `${from}/${to}`);
    }
    const allFuture = resolveRange(
      { range: "custom", from: "2027-01-01", to: "2027-02-01" },
      NOW,
    );
    assert.equal(allFuture.range.key, "30d");
    assert.ok(allFuture.notice);
  },
);
t(`custom ranges are limited to ${MAX_CUSTOM_DAYS} days, keeping the most recent`, () => {
  const x = resolveRange({ range: "custom", from: "2020-01-01", to: "2026-10-09" }, NOW);
  assert.equal(x.range.days, MAX_CUSTOM_DAYS);
  assert.equal(x.range.to, "2026-10-09");
  assert.ok(x.notice);
});
t("the previous period is adjacent and equally long; all-time has none", () => {
  const r = resolveRange({ range: "7d" }, NOW).range;
  const p = previousRange(r)!;
  assert.deepEqual([p.from, p.to, p.days], ["2026-09-26", "2026-10-02", 7]);
  assert.equal(addDays(p.to, 1), r.from);
  assert.equal(
    previousRange(resolveRange({ range: "all" }, NOW, "2026-08-01").range),
    null,
  );
  const one = previousRange(resolveRange({ range: "today" }, NOW).range)!;
  assert.deepEqual([one.from, one.to], ["2026-10-08", "2026-10-08"]);
});
t("date arithmetic is correct across months, years and leap days", () => {
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2024-03-01", -1), "2024-02-29");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(diffDays("2026-01-01", "2026-12-31"), 364);
  assert.equal(datesBetween("2026-02-27", "2026-03-02").length, 4);
  assert.deepEqual(datesBetween("2026-10-09", "2026-10-09"), ["2026-10-09"]);
  assert.deepEqual(lastDates(3, NOW), ["2026-10-07", "2026-10-08", "2026-10-09"]);
});

console.log("Merging daily summaries");
const d = (day: string, time: string) => new Date(`${day}T${time}Z`);
const day = (
  date: string,
  spec: {
    vid: string;
    pv: number;
    ev?: number;
    ret?: boolean;
    src?: string;
    ref?: string | null;
    dev?: string;
    br?: string;
    mins: number;
  }[],
  views: { path: string; vid: string; ms?: number }[],
  events: { name: string; project?: string }[] = [],
): DailyRollup =>
  computeDailyRollup(
    date,
    spec.map((s, i) => ({
      sid: `${date}-${i}`,
      vid: s.vid,
      firstSeen: d(date, "08:00:00"),
      lastSeen: new Date(d(date, "08:00:00").getTime() + s.mins * 60_000),
      pageViews: s.pv,
      events: s.ev ?? 0,
      returning: s.ret,
      source: s.src ?? "Direct",
      refHost: s.ref ?? null,
      device: s.dev ?? "desktop",
      browser: s.br ?? "Chrome",
    })),
    views.map((v) => ({ path: v.path, vid: v.vid, durationMs: v.ms })),
    events,
  );
const d1 = day(
  "2026-10-07",
  [
    { vid: "A", pv: 2, mins: 4, src: "Google", ref: "google.com" },
    { vid: "B", pv: 1, mins: 0 },
  ],
  [
    { path: "/", vid: "A", ms: 20_000 },
    { path: "/projects/yoom", vid: "A", ms: 40_000 },
    { path: "/", vid: "B" },
  ],
  [{ name: "cv_download" }, { name: "project_github_click", project: "yoom" }],
);
const d2 = day(
  "2026-10-08",
  [{ vid: "A", pv: 3, ev: 1, mins: 6, ret: true, dev: "mobile", br: "Safari" }],
  [
    { path: "/", vid: "A", ms: 10_000 },
    { path: "/projects/yoom", vid: "A", ms: 20_000 },
    { path: "/projects/musify", vid: "A" },
  ],
  [
    { name: "cv_download" },
    { name: "project_live_click", project: "yoom" },
    { name: "github_click" },
  ],
);
const d3 = day(
  "2026-10-09",
  [{ vid: "C", pv: 1, mins: 0, src: "LinkedIn", ref: "linkedin.com", dev: "tablet" }],
  [{ path: "/", vid: "C" }],
);
const m = mergeRollups([d1, d2, d3]);
t("totals are the sum of the days", () => {
  assert.deepEqual(
    [m.days, m.visits, m.pageViews, m.bounces, m.uniqueVisitorsSum],
    [3, 4, 7, 2, 4],
  );
  assert.equal(m.totalSessionMs, 10 * 60_000);
  assert.equal(m.avgSessionMs, 150_000);
  assert.equal(m.bounceRate, 0.5);
  assert.equal(m.totalPageMs, 90_000);
  assert.equal(m.timedPageViews, 4);
  assert.equal(m.avgPageMs, 22_500);
});
t(
  "pages merge by path with summed views, visitors and an average over timed views only",
  () => {
    assert.deepEqual(
      m.pages.map((p) => [p.path, p.views, p.visitors]),
      [
        ["/", 4, 4],
        ["/projects/yoom", 2, 2],
        ["/projects/musify", 1, 1],
      ],
    );
    assert.equal(m.pages.find((p) => p.path === "/")!.avgMs, 15_000);
    assert.equal(m.pages.find((p) => p.path === "/projects/musify")!.avgMs, null);
  },
);
t("projects merge views from pages and clicks from events", () => {
  assert.deepEqual(m.projects, [
    { slug: "yoom", views: 2, githubClicks: 1, liveClicks: 1 },
    { slug: "musify", views: 1, githubClicks: 0, liveClicks: 0 },
  ]);
});
t("sources, referrers, devices, browsers and events merge", () => {
  assert.deepEqual(m.sources, [
    { key: "Direct", count: 2 },
    { key: "Google", count: 1 },
    { key: "LinkedIn", count: 1 },
  ]);
  assert.deepEqual(m.referrers.map((r) => r.key).sort(), ["google.com", "linkedin.com"]);
  assert.deepEqual(
    m.devices.map((x) => [x.key, x.count]),
    [
      ["desktop", 2],
      ["mobile", 1],
      ["tablet", 1],
    ],
  );
  assert.equal(m.events.cv_download, 2);
  assert.equal(m.events.github_click, 1);
});
t("an empty list gives zeros and null ratios, never NaN", () => {
  const e = mergeRollups([]);
  assert.deepEqual(
    [e.visits, e.pageViews, e.avgSessionMs, e.bounceRate, e.avgPageMs, e.pages.length],
    [0, 0, null, null, null, 0],
  );
});
t("merging is order-independent and does not mutate its input", () => {
  const before = JSON.stringify([d1, d2, d3]);
  assert.deepEqual(mergeRollups([d3, d1, d2]), m);
  assert.equal(JSON.stringify([d1, d2, d3]), before);
});
t("tables are capped at the top 20", () => {
  const big = computeDailyRollup(
    "2026-10-09",
    [],
    Array.from({ length: 80 }, (_, i) => ({ path: `/projects/p${i}`, vid: "v" })),
    [],
  );
  assert.ok(mergeRollups([big]).pages.length <= 20);
});
t("series are zero-filled in date order, with the average session per day", () => {
  const s = buildSeries(
    "2026-10-06",
    "2026-10-09",
    new Map([
      ["2026-10-07", d1],
      ["2026-10-09", d3],
    ]),
  );
  assert.deepEqual(
    s.map((x) => [x.date, x.visits, x.pageViews]),
    [
      ["2026-10-06", 0, 0],
      ["2026-10-07", 2, 3],
      ["2026-10-08", 0, 0],
      ["2026-10-09", 1, 1],
    ],
  );
  assert.equal(s[1].avgSessionMs, 120_000);
  assert.equal(s[0].avgSessionMs, 0);
});

console.log("Data-source decisions");
t("live days are today plus any recent day without a stored summary", () => {
  assert.deepEqual(liveTargets(NOW, 4, new Set(["2026-10-07", "2026-10-08"])), [
    "2026-10-06",
    "2026-10-09",
  ]);
  assert.deepEqual(
    liveTargets(NOW, 3, new Set(["2026-10-07", "2026-10-08", "2026-10-09"])),
    ["2026-10-09"],
    "today is always recomputed",
  );
  assert.deepEqual(liveTargets(NOW, 2, new Set()), ["2026-10-08", "2026-10-09"]);
});
t(
  "unique visitors are exact while raw data covers the range, approximate when summaries predate it",
  () => {
    const days = new Map([
      ["2026-08-10", { visits: 5 }],
      ["2026-09-20", { visits: 3 }],
    ]);
    const base = { days, sum: 8 };
    assert.equal(
      uniquesAreApproximate({
        ...base,
        from: "2026-09-15",
        to: "2026-10-09",
        earliestRaw: "2026-09-01",
      }),
      false,
      "range starts inside raw coverage",
    );
    assert.equal(
      uniquesAreApproximate({
        ...base,
        from: "2026-08-01",
        to: "2026-10-09",
        earliestRaw: "2026-09-01",
      }),
      true,
      "a summarized day predates raw data",
    );
    assert.equal(
      uniquesAreApproximate({
        ...base,
        from: "2026-08-01",
        to: "2026-08-05",
        earliestRaw: "2026-09-01",
      }),
      false,
      "older range with no traffic in it is exact (zero)",
    );
    assert.equal(
      uniquesAreApproximate({
        ...base,
        from: "2026-08-01",
        to: "2026-10-09",
        earliestRaw: undefined,
      }),
      true,
      "summaries but no raw sessions",
    );
    assert.equal(
      uniquesAreApproximate({
        days: new Map(),
        sum: 0,
        from: "2026-08-01",
        to: "2026-10-09",
        earliestRaw: undefined,
      }),
      false,
      "nothing at all",
    );
  },
);
t("only days after collection began, with no data anywhere, count as missing", () => {
  const have = new Set(["2026-10-01", "2026-10-02", "2026-10-04"]);
  assert.deepEqual(missingDaysIn("2026-09-28", "2026-10-05", "2026-10-01", have), [
    "2026-10-03",
    "2026-10-05",
  ]);
  assert.deepEqual(
    missingDaysIn("2026-09-28", "2026-10-05", undefined, have),
    [],
    "no data yet: nothing is 'missing'",
  );
  assert.deepEqual(
    missingDaysIn("2026-09-01", "2026-09-10", "2026-10-01", new Set()),
    [],
    "days before the site started are not missing",
  );
});

console.log("Numbers and formatting");
t("percentage change handles zero, null, NaN, drops and rises", () => {
  assert.equal(pctChange(150, 100), 50);
  assert.ok(Math.abs(pctChange(100, 150)! + 33.333) < 0.01);
  assert.equal(pctChange(0, 10), -100);
  for (const [a, b] of [
    [5, 0],
    [null, 5],
    [5, null],
    [Number.NaN, 5],
    [5, Infinity],
  ] as const)
    assert.equal(pctChange(a as number, b as number), null, `${a}/${b}`);
});
t("durations read naturally and round at unit boundaries", () => {
  for (const [ms, out] of [
    [0, "—"],
    [null, "—"],
    [Number.NaN, "—"],
    [999, "—"],
    [1000, "1s"],
    [45_400, "45s"],
    [59_600, "1m 00s"],
    [185_000, "3m 05s"],
    [3_599_600, "1h 00m"],
    [4_320_000, "1h 12m"],
  ] as const)
    assert.equal(formatDuration(ms as number), out, String(ms));
});
t("compact numbers and percentages", () => {
  for (const [n, o] of [
    [0, "0"],
    [999, "999"],
    [1000, "1k"],
    [1500, "1.5k"],
    [9999, "10k"],
    [10_000, "10k"],
    [123_456, "123k"],
    [1_250_000, "1.3M"],
    [Number.NaN, "0"],
  ] as const)
    assert.equal(formatCompact(n), o, String(n));
  assert.equal(formatPercent(0.5), "50%");
  assert.equal(formatPercent(0.1234, 1), "12.3%");
  assert.equal(formatPercent(null), "—");
  assert.equal(formatPercent(Number.NaN), "—");
});
t("chart axes use 1-2-5 steps that always contain the data", () => {
  assert.deepEqual(niceScale(0), { max: 4, step: 1 });
  assert.deepEqual(niceScale(7), { max: 8, step: 2 });
  assert.deepEqual(niceScale(100), { max: 100, step: 50 });
  for (const bad of [-5, Number.NaN, Infinity])
    assert.deepEqual(niceScale(bad), { max: 4, step: 1 });
  for (const v of [0.3, 1, 3, 9, 11, 47, 99, 101, 999, 12_345, 1_000_000, 4_200_000]) {
    const s = niceScale(v);
    assert.ok(s.max >= v && s.step > 0 && Number.isFinite(s.max), String(v));
  }
});

console.log("Charts");
const clean = (html: string) =>
  assert.ok(
    !/NaN|Infinity|undefined|null/.test(html),
    "chart output contains an invalid number: " +
      (html.match(/.{20}(NaN|Infinity|undefined|null).{20}/)?.[0] ?? ""),
  );
const pts = (vals: number[]) => vals.map((value, i) => ({ label: `D${i + 1}`, value }));
t(
  "a 14-day series renders bars proportional to the data, each with a tooltip and a table row",
  () => {
    const html = renderToStaticMarkup(
      <TimeSeriesChart
        id="a"
        title="Visits"
        points={pts([0, 2, 4, 8, 1, 0, 3, 5, 6, 2, 9, 4, 1, 7])}
      />,
    );
    clean(html);
    const heights = [...html.matchAll(/<rect[^>]*height="([\d.]+)"/g)].map((x) => +x[1]);
    assert.equal(heights.length, 14);
    assert.equal(heights[0], 0, "zero is no bar");
    assert.ok(
      heights[10] > heights[3] && heights[3] > heights[1],
      "heights follow values",
    );
    assert.ok(Math.abs(heights[10] / heights[3] - 9 / 8) < 0.1);
    assert.equal(
      (html.match(/<tr>/g) ?? []).length,
      14 + 1,
      "one table row per point (plus the header row)",
    );
    assert.ok(html.includes("<title>D11: 9</title>"));
    assert.ok(html.includes('role="img"'));
    assert.ok(html.includes("View data as a table"));
    assert.ok(/peaking at 9 on D11/.test(html), "text summary names the peak");
  },
);
t("long series switch to an area chart (no bars)", () => {
  const html = renderToStaticMarkup(
    <TimeSeriesChart
      id="b"
      title="Visits"
      points={pts(Array.from({ length: 90 }, (_, i) => (i * 7) % 23))}
    />,
  );
  clean(html);
  assert.ok(!html.includes("<rect"));
  assert.ok(html.includes("<path"));
  assert.equal((html.match(/<circle/g) ?? []).length, 90);
});
t("empty, all-zero and single-point series render without invalid numbers", () => {
  for (const p of [[], [0], [0, 0, 0], [5], [0, 0, 7]]) {
    const html = renderToStaticMarkup(
      <TimeSeriesChart id="c" title="Visits" points={pts(p)} />,
    );
    clean(html);
    assert.ok(html.includes("<svg"));
  }
  assert.ok(
    renderToStaticMarkup(<TimeSeriesChart id="c" title="Visits" points={[]} />).includes(
      "no data for this period",
    ),
  );
  assert.ok(
    renderToStaticMarkup(
      <TimeSeriesChart id="c" title="Visits" points={pts([0, 0])} />,
    ).includes("no data for this period"),
  );
});
t("hostile, negative, infinite and non-numeric values never produce broken SVG", () => {
  const html = renderToStaticMarkup(
    <TimeSeriesChart
      id="d"
      title="X"
      points={[
        { label: "a", value: -5 },
        { label: "b", value: Number.NaN },
        { label: "c", value: Infinity },
        { label: "d", value: 3 },
      ]}
    />,
  );
  clean(html);
});
t("labels are escaped, never interpreted as markup", () => {
  const html = renderToStaticMarkup(
    <TimeSeriesChart
      id="e"
      title="T"
      points={[{ label: "<img src=x onerror=alert(1)>", value: 1 }]}
    />,
  );
  assert.ok(!html.includes("<img") && html.includes("&lt;img"));
  const list = renderToStaticMarkup(
    <BarList
      items={[{ label: "<script>alert(1)</script>", value: 2, hint: "<b>x</b>" }]}
    />,
  );
  assert.ok(!list.includes("<script>") && !list.includes("<b>x"));
});
t("each chart on a page has unique accessible ids", () => {
  const a = renderToStaticMarkup(
      <TimeSeriesChart id="one" title="A" points={pts([1])} />,
    ),
    b = renderToStaticMarkup(<TimeSeriesChart id="two" title="B" points={pts([1])} />);
  assert.ok(a.includes('id="one-t"') && b.includes('id="two-t"') && !a.includes("two-t"));
});
t(
  "bar lists show exact values and shares; the top item fills the bar; zero totals are safe",
  () => {
    const html = renderToStaticMarkup(
      <BarList
        items={[
          { label: "Direct", value: 6 },
          { label: "Google", value: 3 },
          { label: "LinkedIn", value: 1 },
        ]}
      />,
    );
    assert.ok(html.includes("60%") && html.includes("30%") && html.includes("10%"));
    assert.ok(
      html.includes("width:100%") &&
        html.includes("width:50%") &&
        html.includes("width:16.666"),
    );
    clean(
      renderToStaticMarkup(
        <BarList
          items={[
            { label: "x", value: 0 },
            { label: "y", value: 0 },
          ]}
        />,
      ),
    );
    assert.ok(
      renderToStaticMarkup(<BarList items={[]} empty="Nothing here" />).includes(
        "Nothing here",
      ),
    );
  },
);

console.log("Dashboard view");
const mk = (over: Partial<DashboardData> = {}): DashboardData => {
  const cur = mergeRollups([d1, d2, d3]),
    prev = mergeRollups([
      day("2026-10-04", [{ vid: "Z", pv: 1, mins: 0 }], [{ path: "/", vid: "Z" }]),
    ]);
  return {
    generatedAt: "2026-10-09T15:30:00.000Z",
    range: { key: "7d", from: "2026-10-03", to: "2026-10-09", days: 7 },
    periods: [
      { label: "Today", visits: 1, uniqueVisitors: 1, uniqueApprox: false, pageViews: 1 },
      {
        label: "Last 7 days",
        visits: 4,
        uniqueVisitors: 3,
        uniqueApprox: false,
        pageViews: 7,
      },
      {
        label: "Last 30 days",
        visits: 4,
        uniqueVisitors: 3,
        uniqueApprox: false,
        pageViews: 7,
      },
      {
        label: "All time",
        visits: 4,
        uniqueVisitors: 3,
        uniqueApprox: true,
        pageViews: 7,
      },
    ],
    current: { ...cur, uniqueVisitors: 3, uniqueApprox: false },
    previous: { ...prev, uniqueVisitors: 1, uniqueApprox: false },
    series: buildSeries(
      "2026-10-03",
      "2026-10-09",
      new Map([
        ["2026-10-07", d1],
        ["2026-10-08", d2],
        ["2026-10-09", d3],
      ]),
    ),
    missingDays: [],
    liveDays: ["2026-10-09"],
    projectTitles: { yoom: "YOOM Video Calls", musify: "Musify" },
    ...over,
  };
};
const html = renderToStaticMarkup(<AnalyticsDashboard data={mk()} />);
t("every section from the spec is present", () => {
  for (const h of [
    "Overview",
    "Selected period",
    "Trends",
    "Content",
    "Audience",
    "Conversions and interactions",
  ])
    assert.ok(html.includes(`>${h}<`), h);
  for (const h of [
    "Top pages",
    "Top projects",
    "Traffic sources",
    "Devices",
    "Top referring sites",
    "Browsers",
    "Visits",
    "Unique visitors",
    "Page views",
    "Average session duration",
  ])
    assert.ok(html.includes(`>${h}<`), h);
  clean(html);
});
t(
  "the four fixed-period cards show visits, visitors and page views; approximate figures are marked",
  () => {
    for (const l of ["Today", "Last 7 days", "Last 30 days", "All time"])
      assert.ok(html.includes(l), l);
    assert.ok(
      html.includes("≈ ") && html.includes("marks unique visitors summed per day"),
    );
    assert.equal(
      renderToStaticMarkup(
        <AnalyticsDashboard
          data={mk({ periods: mk().periods.map((p) => ({ ...p, uniqueApprox: false })) })}
        />,
      ).includes("marks unique visitors summed"),
      false,
    );
  },
);
t(
  "KPIs compare with the previous period: rises are good, a rising bounce rate is bad",
  () => {
    assert.ok(
      html.includes("▲") &&
        html.includes("up versus the previous period") &&
        html.includes("vs previous"),
    );
    const worse = renderToStaticMarkup(
      <AnalyticsDashboard
        data={mk({ previous: { ...mk().previous!, bounceRate: 0.25, visits: 100 } })}
      />,
    );
    assert.ok(
      /text-red-500[^>]*>(<span[^>]*>▲ <\/span>)\d+%/.test(worse),
      "bounce rate up is shown in red",
    );
    assert.ok(
      /text-red-500[^>]*><span[^>]*>▼ <\/span>\d+%/.test(worse),
      "visits down is shown in red",
    );
  },
);
t("all-time has no comparison and says so", () => {
  const h = renderToStaticMarkup(
    <AnalyticsDashboard
      data={mk({
        range: { key: "all", from: "2026-08-01", to: "2026-10-09", days: 70 },
        previous: null,
      })}
    />,
  );
  assert.ok(h.includes("no earlier period") && !h.includes("vs previous"));
});
t("project titles replace slugs, with the slug as a fallback", () => {
  assert.ok(html.includes("YOOM Video Calls") && html.includes("Musify"));
  const h = renderToStaticMarkup(<AnalyticsDashboard data={mk({ projectTitles: {} })} />);
  assert.ok(h.includes("yoom"));
});
t("conversions show counts, rates of visits, and the subscriber note", () => {
  assert.ok(
    html.includes("CV downloads") &&
      html.includes("Contact submissions") &&
      html.includes("GitHub clicks") &&
      html.includes("LinkedIn clicks") &&
      html.includes("Subscriber sign-ups"),
  );
  assert.ok(html.includes("50.0% of visits"), "2 downloads over 4 visits");
  assert.ok(html.includes("when a visitor confirms their email"));
});
t(
  "the date filter links every preset, marks the active one, and offers a custom range capped at today",
  () => {
    for (const k of ["today", "7d", "30d", "90d", "all"])
      assert.ok(html.includes(`href="/admin/analytics?range=${k}"`), k);
    const links = [
      ...html.matchAll(/<a[^>]*href="\/admin\/analytics\?range=(\w+)"[^>]*>/g),
    ];
    assert.deepEqual(
      links.filter((l) => l[0].includes('aria-current="page"')).map((l) => l[1]),
      ["7d"],
      "exactly the selected preset is marked current",
    );
    assert.ok(
      html.includes('name="from"') &&
        html.includes('name="to"') &&
        html.includes('name="range"') &&
        html.includes('value="custom"') &&
        html.includes('max="2026-10-09"'),
    );
  },
);
t("notices appear: invalid range, days with no data, live days, UTC", () => {
  const h = renderToStaticMarkup(
    <AnalyticsDashboard
      data={mk({
        notice: "That date range wasn't valid, so the last 30 days are shown.",
        missingDays: ["2026-10-04", "2026-10-05"],
      })}
    />,
  );
  assert.ok(
    h.includes("wasn&#x27;t valid") &&
      h.includes("2 days in this range have no daily summary"),
  );
  assert.ok(
    html.includes("computed live from raw data") &&
      html.includes("Oct 9") &&
      html.includes("UTC"),
  );
});
t("a period with no traffic shows friendly empty states and no invalid numbers", () => {
  const z = mergeRollups([]);
  const h = renderToStaticMarkup(
    <AnalyticsDashboard
      data={mk({
        current: { ...z, uniqueVisitors: 0, uniqueApprox: false },
        previous: { ...z, uniqueVisitors: 0, uniqueApprox: false },
        series: buildSeries("2026-10-03", "2026-10-09", new Map()),
        liveDays: [],
        periods: mk().periods.map((p) => ({
          ...p,
          visits: 0,
          uniqueVisitors: 0,
          pageViews: 0,
        })),
      })}
    />,
  );
  clean(h);
  assert.ok(
    h.includes("No traffic recorded in this period") &&
      h.includes("No page views in this period") &&
      h.includes("No project page views"),
  );
});
t("hostile content in paths, titles and referrers is escaped", () => {
  const evil = mergeRollups([
    computeDailyRollup(
      "2026-10-09",
      [
        {
          vid: "A",
          firstSeen: d("2026-10-09", "01:00:00"),
          lastSeen: d("2026-10-09", "01:00:01"),
          pageViews: 1,
          source: "<script>x</script>",
          refHost: "<img src=x onerror=1>",
          device: "desktop",
          browser: "<b>b</b>",
        },
      ],
      [
        { path: "/<script>alert(1)</script>", vid: "A" },
        { path: "/projects/evil", vid: "A" },
      ],
      [],
    ),
  ]);
  const h = renderToStaticMarkup(
    <AnalyticsDashboard
      data={mk({
        current: { ...evil, uniqueVisitors: 1, uniqueApprox: false },
        projectTitles: { evil: "<img src=x onerror=alert(1)>" },
      })}
    />,
  );
  assert.ok(
    !h.includes("<script>alert") && !h.includes("<img src=x") && !h.includes("<b>b</b>"),
  );
});
console.log(`\n${passed} dashboard checks passed`);
