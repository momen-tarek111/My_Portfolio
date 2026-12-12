import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { requireAdmin } from "@/lib/auth/dal";
import { rateLimitBackend } from "@/lib/auth/rate-limit";
import { adminOverview, isDbConfigured } from "@/services/admin";
import Link from "next/link";

const when = (iso?: string) =>
  iso
    ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(iso),
      )
    : "";

export default async function AdminDashboard() {
  const session = await requireAdmin();
  const backend = rateLimitBackend();

  if (!isDbConfigured()) {
    return (
      <div className="max-w-3xl space-y-8">
        <PageHeader title="Dashboard" description={`Signed in as ${session.email}.`} />
        <DbRequired />
      </div>
    );
  }

  let o;
  try {
    o = await adminOverview();
  } catch (e) {
    console.error("[admin] dashboard load failed:", e);
    return (
      <div className="max-w-3xl space-y-8">
        <PageHeader title="Dashboard" description={`Signed in as ${session.email}.`} />
        <p role="alert" className="border-line bg-bg-2 rounded-lg border p-6 text-sm">
          Couldn&apos;t reach the database, so the dashboard can&apos;t show your content
          right now. Nothing has been changed. Check{" "}
          <code className="font-mono">MONGODB_URI</code> and your database status, then
          reload.
        </p>
      </div>
    );
  }
  const stats = [
    {
      label: "Unread messages",
      value: o.counts.unreadMessages,
      href: "/admin/messages?filter=unread",
    },
    {
      label: "Projects",
      value: o.counts.projects,
      sub: `${o.counts.published} published`,
      href: "/admin/projects",
    },
    {
      label: "Confirmed subscribers",
      value: o.counts.subscribers,
      href: "/admin/subscribers",
    },
    { label: "Experience", value: o.counts.experience, href: "/admin/experience" },
    { label: "Skills", value: o.counts.skills, href: "/admin/skills" },
    { label: "Education", value: o.counts.education, href: "/admin/education" },
    { label: "Certificates", value: o.counts.certificates, href: "/admin/certificates" },
  ];

  return (
    <div className="max-w-4xl space-y-10">
      <PageHeader title="Dashboard" description={`Signed in as ${session.email}.`} />

      {!o.hasSettings && (
        <p
          role="status"
          className="border-accent-2/40 text-accent-2 rounded-md border px-4 py-3 text-sm"
        >
          No site settings yet. Run <code className="font-mono">npm run seed</code> or{" "}
          <Link href="/admin/settings" className="underline underline-offset-4">
            fill them in here
          </Link>
          . The public site needs them.
        </p>
      )}

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <li key={s.label}>
            <Link
              href={s.href}
              className="border-line bg-bg-2 hover:border-accent block rounded-lg border p-5 transition-colors"
            >
              <p className="text-muted text-sm">{s.label}</p>
              <p className="mt-1 text-3xl font-semibold">{s.value}</p>
              {s.sub && <p className="text-muted mt-1 text-sm">{s.sub}</p>}
            </Link>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-3">
        <Button href="/admin/projects/new">Add project</Button>
        <Button href="/admin/availability" variant="secondary">
          Update availability
        </Button>
        <Button href="/admin/settings" variant="secondary">
          Edit site settings
        </Button>
        <Button href="/" variant="ghost" external>
          View site
        </Button>
      </div>

      <section aria-labelledby="recent">
        <h2 id="recent" className="mb-3 font-medium">
          Recently updated projects
        </h2>
        {o.recent.length === 0 ? (
          <p className="text-muted text-sm">Nothing yet.</p>
        ) : (
          <ul className="border-line divide-line bg-bg-2 divide-y rounded-lg border">
            {o.recent.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-4 p-3 text-sm"
              >
                <Link
                  href={`/admin/projects/${p.id}`}
                  className="hover:text-accent truncate font-medium"
                >
                  {p.title}
                </Link>
                <span className="text-muted shrink-0">
                  {p.published ? "" : "Draft · "}
                  {when(p.updatedAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Card>
        <h2 className="font-medium">Session and security</h2>
        <dl className="divide-line mt-4 divide-y text-sm">
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-muted">Session expires</dt>
            <dd>{when(new Date(session.expiresAt).toISOString())}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-muted">Login rate limiting</dt>
            <dd>
              {backend === "database"
                ? "Active (shared, MongoDB)"
                : "Active (in memory, this process only)"}
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}
