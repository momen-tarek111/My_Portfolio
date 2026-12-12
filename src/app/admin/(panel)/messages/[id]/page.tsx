import Link from "next/link";
import { notFound } from "next/navigation";
import { DbRequired, PageHeader } from "@/components/admin/admin-ui";
import { AutoMarkRead, MessageActions } from "@/components/admin/message-actions";
import { deleteMessage } from "@/lib/admin/messages-actions";
import { isDbConfigured } from "@/services/admin";
import { getMessage } from "@/services/messages";

export const metadata = { title: "Message" };

const when = (iso: string) =>
  new Intl.DateTimeFormat("en", { dateStyle: "full", timeStyle: "short" }).format(
    new Date(iso),
  );
const EMAIL_NOTE: Record<string, string> = {
  pending: "Notification pending",
  sent: "Notification email sent",
  failed: "Notification email failed",
  skipped: "No notification sent",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title="Message" />
        <DbRequired />
      </>
    );
  const m = await getMessage(id);
  if (!m) notFound();

  return (
    <div className="max-w-3xl">
      <Link
        href="/admin/messages"
        className="text-muted hover:text-accent font-mono text-sm"
      >
        ← Back to messages
      </Link>
      <AutoMarkRead id={m.id} status={m.status} />
      <header className="mt-6">
        <h1 className="text-2xl font-semibold tracking-tight">{m.subject}</h1>
        <p className="text-muted mt-2">
          From <span className="text-fg font-medium">{m.name}</span> ·{" "}
          <a
            href={`mailto:${m.email}`}
            className="text-accent underline underline-offset-4"
          >
            {m.email}
          </a>
        </p>
        <p className="text-muted mt-1 text-sm">
          <time dateTime={m.createdAt}>{when(m.createdAt)}</time> ·{" "}
          {m.status === "new" ? "Unread" : m.status === "read" ? "Read" : "Archived"} ·{" "}
          {EMAIL_NOTE[m.emailStatus] ?? m.emailStatus}
          {m.emailDetail ? ` (${m.emailDetail})` : ""}
        </p>
        {m.flags.length > 0 && (
          <p
            role="note"
            className="mt-3 rounded-md border border-red-500/40 p-3 text-sm text-red-500"
          >
            Automatically archived as suspicious ({m.flags.join(", ")}). If this is a real
            person, use “Move to inbox” and reply.
          </p>
        )}
      </header>
      {/* Plain text only: React escapes it, and nothing is auto-linked. */}
      <div className="border-line bg-bg-2 mt-8 rounded-lg border p-6 leading-7 whitespace-pre-wrap">
        {m.message}
      </div>
      <div className="mt-8">
        <MessageActions
          id={m.id}
          status={m.status}
          subject={m.subject}
          email={m.email}
          remove={deleteMessage.bind(null, m.id)}
        />
      </div>
    </div>
  );
}
