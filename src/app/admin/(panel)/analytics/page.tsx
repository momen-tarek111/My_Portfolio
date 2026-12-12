import Link from "next/link";
import { AnalyticsDashboard } from "@/components/admin/analytics-dashboard";
import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { RollupButton } from "@/components/admin/rollup-button";
import { loadDashboard } from "@/lib/analytics/dashboard-data";
import { retentionDays } from "@/lib/analytics/retention";
import { isDbConfigured } from "@/services/admin";
import { collectionStatus } from "@/services/analytics-admin";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

const when = (iso?: string) =>
  iso
    ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(iso),
      )
    : "never";
const n = (v: number) => v.toLocaleString("en");

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title="Analytics" />
        <DbRequired />
      </>
    );
  const sp = await searchParams;
  let data, status;
  try {
    [data, status] = await Promise.all([
      loadDashboard({ range: sp.range, from: sp.from, to: sp.to }),
      collectionStatus(),
    ]);
  } catch (e) {
    console.error("[admin] analytics load failed:", e);
    return (
      <>
        <PageHeader title="Analytics" />
        <p
          role="alert"
          className="border-line bg-bg-2 max-w-2xl rounded-lg border p-6 text-sm"
        >
          Couldn&apos;t reach the database, so the analytics can&apos;t be shown right
          now. Nothing has been changed.
        </p>
      </>
    );
  }

  return (
    <div className="max-w-6xl space-y-14">
      <PageHeader
        title="Analytics"
        description="Private, first-party traffic analytics. Your own visits are never counted."
      />
      <AnalyticsDashboard data={data} />

      <details className="border-line rounded-lg border">
        <summary className="hover:text-accent cursor-pointer p-5 font-medium">
          Data collection status
        </summary>
        <div className="border-line space-y-8 border-t p-5">
          <dl className="divide-line divide-y text-sm">
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Last 24 hours</dt>
              <dd>
                {n(status.last24h.sessions)} sessions · {n(status.last24h.pageViews)} page
                views · {n(status.last24h.events)} events
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Last page view recorded</dt>
              <dd>{when(status.lastPageViewAt)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Stored raw records</dt>
              <dd>
                {n(status.totals.sessions)} sessions · {n(status.totals.pageViews)} page
                views · {n(status.totals.events)} events
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-muted">Raw data kept for</dt>
              <dd>{retentionDays()} days, then deleted automatically</dd>
            </div>
          </dl>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-medium">Daily summaries</h2>
              <RollupButton days={7} />
            </div>
            {status.rollups.length === 0 ? (
              <p className="text-muted text-sm">
                No stored summaries yet. The dashboard computes recent days live; schedule
                the daily job (see the README) so older days stay available after raw data
                expires.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="border-line w-full border-collapse overflow-hidden rounded-lg border text-sm">
                  <caption className="sr-only">
                    Most recent stored daily summaries
                  </caption>
                  <thead className="bg-bg-2 text-left">
                    <tr>
                      <th className="p-3 font-medium">Date (UTC)</th>
                      <th className="p-3 font-medium">Visits</th>
                      <th className="p-3 font-medium">Page views</th>
                      <th className="p-3 font-medium">Computed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-line divide-y">
                    {status.rollups.map((r) => (
                      <tr key={r.date}>
                        <td className="p-3 font-mono">{r.date}</td>
                        <td className="p-3">{n(r.visits)}</td>
                        <td className="p-3">{n(r.pageViews)}</td>
                        <td className="text-muted p-3">{when(r.computedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <p className="text-muted text-sm">
            What is collected is described on the public{" "}
            <Link href="/privacy" className="text-accent underline underline-offset-4">
              privacy page
            </Link>
            .
          </p>
        </div>
      </details>
    </div>
  );
}
