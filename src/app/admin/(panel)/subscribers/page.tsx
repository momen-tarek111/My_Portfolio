import Link from "next/link";
import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { SubscriberActions } from "@/components/admin/subscriber-actions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { deleteSubscriber } from "@/lib/admin/subscribers-actions";
import { getEmailConfig } from "@/lib/contact/email";
import { tokenSecret } from "@/lib/subscribers/tokens";
import {
  SUBSCRIBER_FILTERS,
  type SubscriberFilter,
  isSubscriberFilter,
} from "@/lib/validation/subscriber";
import { isDbConfigured } from "@/services/admin";
import {
  listSubscribers,
  recentNotifications,
  subscriberCounts,
} from "@/services/subscribers";

export const metadata = { title: "Subscribers" };

const LABEL: Record<SubscriberFilter, string> = {
  all: "All",
  confirmed: "Confirmed",
  unconfirmed: "Unconfirmed",
};
const when = (iso: string) =>
  new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string; page?: string; notice?: string }>;
}) {
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title="Subscribers" />
        <DbRequired />
      </>
    );
  const sp = await searchParams;
  const filter: SubscriberFilter = isSubscriberFilter(sp.filter) ? sp.filter : "all";
  const q = (sp.q ?? "").slice(0, 80);
  const [list, counts, notifications] = await Promise.all([
    listSubscribers(filter, q, Number(sp.page) || 1),
    subscriberCounts(),
    recentNotifications(8).catch(() => []),
  ]);
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { filter: filter === "all" ? undefined : filter, q, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return `/admin/subscribers${s ? `?${s}` : ""}`;
  };
  const emailReady = getEmailConfig() !== null;
  const secretReady = tokenSecret() !== null;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Subscribers"
        description="People who asked for an email when you publish a project or role. Only confirmed subscribers are ever emailed."
      />
      {sp.notice && (
        <p
          role="status"
          className={`mb-6 rounded-md border px-4 py-3 text-sm ${sp.notice === "removed" ? "border-accent/40 text-accent" : "border-red-500/50 text-red-500"}`}
        >
          {sp.notice === "removed"
            ? "Subscriber removed."
            : "Something went wrong. Nothing was changed."}
        </p>
      )}
      {(!emailReady || !secretReady) && (
        <p
          role="status"
          className="border-accent-2/40 text-accent-2 mb-6 rounded-md border px-4 py-3 text-sm"
        >
          {!secretReady ? (
            <>
              Sign-ups are switched off: set{" "}
              <code className="font-mono">AUTH_SECRET</code> (or{" "}
              <code className="font-mono">SUBSCRIBER_SECRET</code>) so unsubscribe links
              can be created.{" "}
            </>
          ) : null}
          {!emailReady ? (
            <>
              No email is sent until <code className="font-mono">RESEND_API_KEY</code> is
              set, so nobody can confirm.
            </>
          ) : null}
        </p>
      )}

      <ul className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          ["Total", counts.total],
          ["Confirmed", counts.confirmed],
          ["Unconfirmed", counts.unconfirmed],
        ].map(([label, n]) => (
          <li key={label} className="border-line bg-bg-2 rounded-lg border p-5">
            <p className="text-muted text-sm">{label}</p>
            <p className="mt-1 text-3xl font-semibold">{n}</p>
          </li>
        ))}
      </ul>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Subscriber filters" className="flex flex-wrap gap-2">
          {SUBSCRIBER_FILTERS.map((f) => (
            <Link
              key={f}
              href={href({ filter: f === "all" ? undefined : f, page: undefined })}
              aria-current={f === filter ? "page" : undefined}
              className={`rounded-md border px-3 py-1.5 text-sm ${f === filter ? "border-accent text-accent" : "border-line text-muted hover:text-fg"}`}
            >
              {LABEL[f]}{" "}
              <span className="font-mono text-xs">
                {f === "all" ? counts.total : counts[f]}
              </span>
            </Link>
          ))}
        </nav>
        <form role="search" className="flex gap-2">
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <label htmlFor="sub-q" className="sr-only">
            Search subscribers
          </label>
          <input
            id="sub-q"
            name="q"
            defaultValue={q}
            placeholder="Search by email"
            className="border-line bg-bg-2 h-10 w-56 rounded-md border px-3 text-sm"
          />
          <Button type="submit" variant="secondary" size="sm">
            Search
          </Button>
        </form>
      </div>

      {list.rows.length === 0 ? (
        <EmptyState
          title={
            q
              ? "No subscribers match your search"
              : `No ${filter === "all" ? "" : LABEL[filter].toLowerCase() + " "}subscribers yet`
          }
          description={
            q ? undefined : "Sign-ups from the box on your home page will show up here."
          }
        />
      ) : (
        <ul className="border-line divide-line bg-bg-2 divide-y rounded-lg border">
          {list.rows.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{s.email}</p>
                <p className="text-muted mt-0.5 text-sm">
                  <span
                    className={`mr-2 rounded-full border px-2 py-0.5 font-mono text-xs ${s.confirmed ? "border-accent/40 text-accent" : "border-line"}`}
                  >
                    {s.confirmed ? "confirmed" : "unconfirmed"}
                  </span>
                  {s.confirmed && s.confirmedAt
                    ? `Confirmed ${when(s.confirmedAt)}`
                    : `Signed up ${when(s.subscribedAt)}`}
                </p>
              </div>
              <SubscriberActions
                id={s.id}
                email={s.email}
                confirmed={s.confirmed}
                remove={deleteSubscriber.bind(null, s.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {list.pages > 1 && (
        <nav
          aria-label="Pagination"
          className="mt-6 flex items-center justify-between text-sm"
        >
          {list.page > 1 ? (
            <Link
              href={href({ page: String(list.page - 1) })}
              className="text-accent underline underline-offset-4"
            >
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {list.page} of {list.pages}
          </span>
          {list.page < list.pages ? (
            <Link
              href={href({ page: String(list.page + 1) })}
              className="text-accent underline underline-offset-4"
            >
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}

      <section aria-labelledby="notif" className="mt-12">
        <h2 id="notif" className="font-medium">
          Recent update emails
        </h2>
        <p className="text-muted mt-1 text-sm">
          Tick “Notify subscribers” when you save a published project or role. Each person
          is emailed at most once per item; failed sends are retried if you save it again
          with the box ticked.
        </p>
        {notifications.length === 0 ? (
          <p className="text-muted mt-4 text-sm">Nothing sent yet.</p>
        ) : (
          <ul className="border-line divide-line bg-bg-2 mt-4 divide-y rounded-lg border">
            {notifications.map((n) => (
              <li
                key={`${n.type}:${n.entityId}`}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-4 text-sm"
              >
                <span className="min-w-0">
                  <span className="text-muted mr-2 font-mono text-xs">{n.type}</span>
                  <span className="font-medium">{n.label}</span>
                </span>
                <span className="text-muted">
                  {n.sent} sent
                  {n.failed > 0 && (
                    <span className="text-red-500"> · {n.failed} failed</span>
                  )}
                  {n.skipped > 0 && ` · ${n.skipped} not sent (email not configured)`}
                  {n.pending > 0 && ` · ${n.pending} pending`} · {when(n.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
