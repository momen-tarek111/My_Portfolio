import type { ContactInput } from "@/lib/validation/contact";

export const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export type EmailConfig = { apiKey: string; from: string };

/** Resend. `from` must be on a domain verified in Resend (the default only works for testing). */
export function getEmailConfig(): EmailConfig | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    from: process.env.CONTACT_FROM_EMAIL?.trim() || "Portfolio <onboarding@resend.dev>",
  };
}

export type OutgoingEmail = {
  from: string;
  to: string[];
  subject: string;
  text: string;
  html: string;
  reply_to?: string;
  headers?: Record<string, string>;
};

export function buildContactEmail(
  m: ContactInput,
  o: { id: string; to: string; from: string; adminUrl: string },
): OutgoingEmail {
  const link = `${o.adminUrl.replace(/\/$/, "")}/admin/messages/${o.id}`;
  const subject = `New message: ${m.subject}`.replace(/[\r\n]+/g, " ").slice(0, 150);
  const text = `${m.name} <${m.email}> sent you a message.\n\nSubject: ${m.subject}\n\n${m.message}\n\n---\nOpen in your inbox: ${link}\nReply directly to this email to answer ${m.name}.`;
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#111722">
<p><strong>${escapeHtml(m.name)}</strong> (<a href="mailto:${escapeHtml(m.email)}">${escapeHtml(m.email)}</a>) sent you a message.</p>
<p style="margin:0 0 4px"><strong>Subject:</strong> ${escapeHtml(m.subject)}</p>
<blockquote style="margin:12px 0;padding:8px 16px;border-left:3px solid #00e5a0;white-space:pre-wrap">${escapeHtml(m.message)}</blockquote>
<p><a href="${escapeHtml(link)}">Open in your inbox</a> · or reply to this email to answer ${escapeHtml(m.name)}.</p>
</div>`;
  return { from: o.from, to: [o.to], subject, text, html, reply_to: m.email };
}

export type SendResult = {
  status: "sent" | "failed" | "skipped";
  detail?: string;
  /** Resend's message id, when the provider returned one. */
  id?: string;
};

export async function sendEmail(
  cfg: EmailConfig | null,
  mail: OutgoingEmail,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  if (!cfg) return { status: "skipped", detail: "RESEND_API_KEY is not set" };
  try {
    const res = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(mail),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return { status: "failed", detail: `Resend responded ${res.status}` };
    const body = (await res.json().catch(() => null)) as { id?: unknown } | null;
    return typeof body?.id === "string"
      ? { status: "sent", id: body.id }
      : { status: "sent" };
  } catch {
    return { status: "failed", detail: "Couldn't reach Resend" };
  }
}
