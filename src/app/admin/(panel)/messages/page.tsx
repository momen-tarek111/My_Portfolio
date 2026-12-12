import Link from "next/link";
import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { isDbConfigured } from "@/services/admin";
import {
  FILTERS,
  type MessageFilter,
  isFilter,
  listMessages,
  messageCounts,
} from "@/services/messages";

export const metadata = { title: "Messages" };

const LABEL: Record<MessageFilter, string> = {
  inbox: "Inbox",
  unread: "Unread",
  read: "Read",
  archived: "Archived",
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
        <PageHeader title="Messages" />
        <DbRequired />
      </>
    );
  const sp = await searchParams;
  const filter: MessageFilter = isFilter(sp.filter) ? sp.filter : "inbox";
  const q = (sp.q ?? "").slice(0, 80);
  const [list, counts] = await Promise.all([
    listMessages(filter, q, Number(sp.page) || 1),
    messageCounts(),
  ]);
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { filter, q, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return `/admin/messages${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Messages"
        description="Everything sent through the contact form. Only you can see these."
      />
      {sp.notice && (
        <p
          role="status"
          className={`mb-6 rounded-md border px-4 py-3 text-sm ${sp.notice === "deleted" ? "border-accent/40 text-accent" : "border-red-500/50 text-red-500"}`}
        >
          {sp.notice === "deleted"
            ? "Message deleted."
            : "Something went wrong. Nothing was changed."}
        </p>
      )}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Message filters" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Link
              key={f}
              href={href({ filter: f === "inbox" ? undefined : f, page: undefined })}
              aria-current={f === filter ? "page" : undefined}
              className={`rounded-md border px-3 py-1.5 text-sm ${f === filter ? "border-accent text-accent" : "border-line text-muted hover:text-fg"}`}
            >
              {LABEL[f]} <span className="font-mono text-xs">{counts[f]}</span>
            </Link>
          ))}
        </nav>
        <form role="search" className="flex gap-2">
          {filter !== "inbox" && <input type="hidden" name="filter" value={filter} />}
          <label htmlFor="msg-q" className="sr-only">
            Search messages
          </label>
          <input
            id="msg-q"
            name="q"
            defaultValue={q}
            placeholder="Search name, email or text"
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
              ? "No messages match your search"
              : `No ${filter === "inbox" ? "" : LABEL[filter].toLowerCase() + " "}messages`
          }
          description={q ? undefined : "New contact-form messages will show up here."}
        />
      ) : (
        <ul className="border-line divide-line bg-bg-2 divide-y rounded-lg border">
          {list.rows.map((m) => (
            <li key={m.id}>
              <Link
                href={`/admin/messages/${m.id}`}
                className="hover:bg-bg flex items-start gap-3 p-4"
              >
                <span
                  aria-hidden
                  className={`mt-2 h-2 w-2 shrink-0 rounded-full ${m.status === "new" ? "bg-accent" : "bg-transparent"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span
                      className={m.status === "new" ? "font-semibold" : "font-medium"}
                    >
                      {m.name}
                      {m.status === "new" && <span className="sr-only"> (unread)</span>}
                    </span>
                    <time dateTime={m.createdAt} className="text-muted text-xs">
                      {when(m.createdAt)}
                    </time>
                  </span>
                  <span
                    className={`block truncate ${m.status === "new" ? "" : "text-muted"}`}
                  >
                    {m.subject}
                  </span>
                  <span className="text-muted block truncate text-sm">
                    {m.message.replace(/\s+/g, " ").slice(0, 140)}
                  </span>
                  {m.flags.length > 0 && (
                    <span className="mt-1 inline-block rounded-full border border-red-500/40 px-2 py-0.5 font-mono text-xs text-red-500">
                      flagged: {m.flags.join(", ")}
                    </span>
                  )}
                </span>
              </Link>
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
    </>
  );
}
