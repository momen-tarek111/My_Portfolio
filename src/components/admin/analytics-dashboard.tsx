import Link from "next/link";
import { BarList, TimeSeriesChart } from "@/components/admin/charts";
import { Button } from "@/components/ui/button";
import {
  type DashboardData,
  type Preset,
  eventCount,
  formatCompact,
  formatDuration,
  formatPercent,
  pctChange,
} from "@/lib/analytics/dashboard";

const short = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const long = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const label = (d: string) => short.format(new Date(`${d}T00:00:00Z`));
const num = (n: number) => n.toLocaleString("en");

const PRESET_LABELS: [Preset, string][] = [
  ["today", "Today"],
  ["7d", "7 days"],
  ["30d", "30 days"],
  ["90d", "90 days"],
  ["all", "All time"],
];

function Section({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div>
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {note && <p className="text-muted mt-1 text-sm">{note}</p>}
      </div>
      {children}
    </section>
  );
}
const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="border-line bg-bg-2 min-w-0 rounded-lg border p-5">
    <h3 className="mb-4 font-medium">{title}</h3>
    {children}
  </div>
);

/** Change versus the previous period. `lowerIsBetter` flips the color for metrics like bounce rate. */
function Delta({
  cur,
  prev,
  lowerIsBetter,
}: {
  cur: number | null;
  prev: number | null;
  lowerIsBetter?: boolean;
}) {
  const p = pctChange(cur, prev);
  if (p === null)
    return <span className="text-muted text-xs">No earlier data to compare</span>;
  if (Math.abs(p) < 0.5)
    return <span className="text-muted text-xs">No change vs previous period</span>;
  const up = p > 0,
    good = lowerIsBetter ? !up : up;
  return (
    <span className={`text-xs ${good ? "text-accent" : "text-red-500"}`}>
      <span aria-hidden>{up ? "▲" : "▼"} </span>
      {Math.abs(Math.round(p))}%
      <span className="sr-only"> {up ? "up" : "down"} versus the previous period</span>
      <span className="text-muted"> vs previous</span>
    </span>
  );
}

export function AnalyticsDashboard({ data }: { data: DashboardData }) {
  const { current: c, previous: p, range, series } = data;
  const approx = c.uniqueApprox || data.periods.some((x) => x.uniqueApprox);
  const events = (n: string) => eventCount(c, n);
  const hasData = c.visits > 0 || c.pageViews > 0;
  const title = (slug: string) => data.projectTitles[slug] ?? slug;

  const kpis = [
    { name: "Visits", value: num(c.visits), cur: c.visits, prev: p?.visits ?? null },
    {
      name: "Unique visitors",
      value: `${c.uniqueApprox ? "≈ " : ""}${num(c.uniqueVisitors)}`,
      cur: c.uniqueVisitors,
      prev: p?.uniqueVisitors ?? null,
    },
    {
      name: "Page views",
      value: num(c.pageViews),
      cur: c.pageViews,
      prev: p?.pageViews ?? null,
    },
    {
      name: "Avg. session",
      value: formatDuration(c.avgSessionMs),
      cur: c.avgSessionMs,
      prev: p?.avgSessionMs ?? null,
    },
    {
      name: "Avg. time on page",
      value: formatDuration(c.avgPageMs),
      cur: c.avgPageMs,
      prev: p?.avgPageMs ?? null,
    },
    {
      name: "Bounce rate",
      value: formatPercent(c.bounceRate),
      cur: c.bounceRate,
      prev: p?.bounceRate ?? null,
      lowerIsBetter: true,
    },
  ];
  const conversions = [
    { name: "CV downloads", n: events("cv_download"), rate: true },
    { name: "CV views", n: events("cv_view") },
    { name: "Contact submissions", n: events("contact_submit"), rate: true },
    { name: "GitHub clicks", n: events("github_click") },
    { name: "LinkedIn clicks", n: events("linkedin_click") },
    { name: "Email clicks", n: events("email_click") },
    { name: "WhatsApp clicks", n: events("whatsapp_click") },
    {
      name: "Subscriber sign-ups",
      n: events("subscriber_signup"),
      note: "Counted when a visitor confirms their email.",
    },
  ];

  return (
    <div className="space-y-12">
      {/* Date filter */}
      <div className="space-y-3">
        <nav aria-label="Date range" className="flex flex-wrap items-center gap-2">
          {PRESET_LABELS.map(([k, l]) => (
            <Link
              key={k}
              href={`/admin/analytics?range=${k}`}
              aria-current={range.key === k ? "page" : undefined}
              className={`rounded-md border px-3 py-1.5 text-sm ${range.key === k ? "border-accent text-accent" : "border-line text-muted hover:text-fg"}`}
            >
              {l}
            </Link>
          ))}
          <form
            className="ml-auto flex flex-wrap items-end gap-2"
            aria-label="Custom date range"
          >
            <input type="hidden" name="range" value="custom" />
            <label className="text-muted text-xs">
              From
              <input
                type="date"
                name="from"
                defaultValue={range.from}
                max={data.generatedAt.slice(0, 10)}
                className="border-line bg-bg-2 text-fg mt-1 block h-9 rounded-md border px-2 text-sm"
              />
            </label>
            <label className="text-muted text-xs">
              To
              <input
                type="date"
                name="to"
                defaultValue={range.to}
                max={data.generatedAt.slice(0, 10)}
                className="border-line bg-bg-2 text-fg mt-1 block h-9 rounded-md border px-2 text-sm"
              />
            </label>
            <Button type="submit" size="sm" variant="secondary">
              Apply
            </Button>
          </form>
        </nav>
        <p className="text-muted text-sm">
          Showing{" "}
          <strong className="text-fg">
            {long.format(new Date(`${range.from}T00:00:00Z`))}
          </strong>
          {range.from !== range.to && (
            <>
              {" "}
              to{" "}
              <strong className="text-fg">
                {long.format(new Date(`${range.to}T00:00:00Z`))}
              </strong>
            </>
          )}{" "}
          ({range.days} day{range.days > 1 ? "s" : ""}, UTC).
        </p>
        {data.notice && (
          <p
            role="status"
            className="border-accent-2/40 text-accent-2 rounded-md border px-3 py-2 text-sm"
          >
            {data.notice}
          </p>
        )}
        {data.missingDays.length > 0 && (
          <p
            role="status"
            className="border-line text-muted rounded-md border px-3 py-2 text-sm"
          >
            {data.missingDays.length} day{data.missingDays.length > 1 ? "s" : ""} in this
            range {data.missingDays.length > 1 ? "have" : "has"} no daily summary and no
            raw data left, so {data.missingDays.length > 1 ? "they show" : "it shows"} as
            zero. Recomputing can only restore days whose raw data still exists.
          </p>
        )}
      </div>

      {/* Fixed-period overview */}
      <Section
        id="overview"
        title="Overview"
        note="Fixed periods, independent of the date filter."
      >
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.periods.map((x) => (
            <li key={x.label} className="border-line bg-bg-2 rounded-lg border p-5">
              <p className="text-muted text-sm">{x.label}</p>
              <p className="mt-1 text-3xl font-semibold tabular-nums">
                {num(x.visits)}
                <span className="text-muted ml-2 text-sm font-normal">visits</span>
              </p>
              <dl className="text-muted mt-3 flex gap-6 text-sm">
                <div>
                  <dt className="sr-only">Unique visitors</dt>
                  <dd>
                    <span className="text-fg tabular-nums">
                      {x.uniqueApprox ? "≈ " : ""}
                      {num(x.uniqueVisitors)}
                    </span>{" "}
                    visitors
                  </dd>
                </div>
                <div>
                  <dt className="sr-only">Page views</dt>
                  <dd>
                    <span className="text-fg tabular-nums">{num(x.pageViews)}</span> views
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </Section>

      {/* Range KPIs */}
      <Section
        id="kpis"
        title="Selected period"
        note={
          p
            ? "Compared with the equally long period just before it."
            : "All time has no earlier period to compare with."
        }
      >
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((k) => (
            <li key={k.name} className="border-line bg-bg-2 rounded-lg border p-5">
              <p className="text-muted text-sm">{k.name}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{k.value}</p>
              <div className="mt-2">
                {p ? (
                  <Delta cur={k.cur} prev={k.prev} lowerIsBetter={k.lowerIsBetter} />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        {!hasData && (
          <p className="text-muted text-sm">
            No traffic recorded in this period. If the site is new, browse it in a private
            window and come back, or see the collection status below.
          </p>
        )}
      </Section>

      {/* Charts */}
      <Section id="charts" title="Trends">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel title="Visits">
            <TimeSeriesChart
              id="c-visits"
              title="Visits"
              points={series.map((s) => ({ label: label(s.date), value: s.visits }))}
            />
          </Panel>
          <Panel title="Unique visitors">
            <TimeSeriesChart
              id="c-unique"
              title="Unique visitors"
              points={series.map((s) => ({
                label: label(s.date),
                value: s.uniqueVisitors,
              }))}
            />
          </Panel>
          <Panel title="Page views">
            <TimeSeriesChart
              id="c-views"
              title="Page views"
              points={series.map((s) => ({ label: label(s.date), value: s.pageViews }))}
            />
          </Panel>
          <Panel title="Average session duration">
            <TimeSeriesChart
              id="c-duration"
              title="Average session duration"
              points={series.map((s) => ({
                label: label(s.date),
                value: s.avgSessionMs,
              }))}
              format={(n) => (n >= 1000 ? formatDuration(n) : "0")}
            />
          </Panel>
        </div>
      </Section>

      {/* Top pages and projects */}
      <Section id="content" title="Content">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel title="Top pages">
            {c.pages.length === 0 ? (
              <p className="text-muted text-sm">No page views in this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Top pages</caption>
                  <thead>
                    <tr className="text-muted">
                      <th className="pb-2 font-medium">Path</th>
                      <th className="pb-2 text-right font-medium">Views</th>
                      <th className="pb-2 text-right font-medium">Visitors</th>
                      <th className="pb-2 text-right font-medium">Avg. time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-line divide-y">
                    {c.pages.slice(0, 10).map((pg) => (
                      <tr key={pg.path}>
                        <td
                          className="max-w-[16rem] truncate py-2 pr-3 font-mono text-xs"
                          title={pg.path}
                        >
                          {pg.path}
                        </td>
                        <td className="py-2 text-right tabular-nums">{num(pg.views)}</td>
                        <td className="py-2 text-right tabular-nums">
                          {num(pg.visitors)}
                        </td>
                        <td className="text-muted py-2 text-right tabular-nums">
                          {formatDuration(pg.avgMs)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <Panel title="Top projects">
            {c.projects.length === 0 ? (
              <p className="text-muted text-sm">No project page views in this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Top projects</caption>
                  <thead>
                    <tr className="text-muted">
                      <th className="pb-2 font-medium">Project</th>
                      <th className="pb-2 text-right font-medium">Views</th>
                      <th className="pb-2 text-right font-medium">GitHub</th>
                      <th className="pb-2 text-right font-medium">Live</th>
                    </tr>
                  </thead>
                  <tbody className="divide-line divide-y">
                    {c.projects.slice(0, 10).map((pr) => (
                      <tr key={pr.slug}>
                        <td
                          className="max-w-[14rem] truncate py-2 pr-3"
                          title={title(pr.slug)}
                        >
                          {title(pr.slug)}
                        </td>
                        <td className="py-2 text-right tabular-nums">{num(pr.views)}</td>
                        <td className="py-2 text-right tabular-nums">
                          {num(pr.githubClicks)}
                        </td>
                        <td className="py-2 text-right tabular-nums">
                          {num(pr.liveClicks)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </Section>

      {/* Audience */}
      <Section id="audience" title="Audience" note="Counted per visit.">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Panel title="Traffic sources">
            <BarList items={c.sources.map((s) => ({ label: s.key, value: s.count }))} />
          </Panel>
          <Panel title="Devices">
            <BarList
              items={c.devices.map((s) => ({
                label: s.key[0].toUpperCase() + s.key.slice(1),
                value: s.count,
              }))}
            />
          </Panel>
          <Panel title="Top referring sites">
            <BarList
              items={c.referrers
                .slice(0, 8)
                .map((s) => ({ label: s.key, value: s.count }))}
              empty="No referrals: every visit in this period was direct."
            />
          </Panel>
          <Panel title="Browsers">
            <BarList
              items={c.browsers
                .slice(0, 8)
                .map((s) => ({ label: s.key, value: s.count }))}
            />
          </Panel>
        </div>
      </Section>

      {/* Conversions */}
      <Section id="conversions" title="Conversions and interactions">
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {conversions.map((x) => (
            <li key={x.name} className="border-line bg-bg-2 rounded-lg border p-5">
              <p className="text-muted text-sm">{x.name}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {formatCompact(x.n)}
              </p>
              {x.rate && c.visits > 0 && (
                <p className="text-muted mt-1 text-xs">
                  {formatPercent(x.n / c.visits, 1)} of visits
                </p>
              )}
              {x.note && <p className="text-muted mt-1 text-xs">{x.note}</p>}
            </li>
          ))}
        </ul>
      </Section>

      <footer className="text-muted space-y-1 text-xs">
        <p>
          Days are UTC.{" "}
          {data.liveDays.length > 0 && (
            <>
              Figures for {data.liveDays.map(label).join(", ")} are computed live from raw
              data.{" "}
            </>
          )}
          Updated{" "}
          {new Intl.DateTimeFormat("en", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "UTC",
          }).format(new Date(data.generatedAt))}{" "}
          UTC.
        </p>
        {approx && (
          <p>
            “≈” marks unique visitors summed per day because the raw data no longer covers
            the whole period; a visitor who returned on several days is counted once per
            day there.
          </p>
        )}
        <p>
          Top-page and top-project “visitors” are daily unique counts added together. Your
          own visits are never counted.
        </p>
      </footer>
    </div>
  );
}
