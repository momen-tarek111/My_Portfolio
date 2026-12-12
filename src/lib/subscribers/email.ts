import { escapeHtml, type OutgoingEmail } from "@/lib/contact/email";

/**
 * Subscriber emails: short, plain and professional. Every value that came from a person or the CMS is escaped,
 * and every link is built from the configured site URL (never from request data).
 */
const wrap = (inner: string) =>
  `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#111722;max-width:520px">${inner}</div>`;
const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="background:#047857;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;display:inline-block;font-weight:600">${escapeHtml(label)}</a></p>`;
const oneLine = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);

type Base = { to: string; from: string; siteName: string };

export const confirmUrl = (site: string, token: string) =>
  `${site.replace(/\/$/, "")}/subscribe/confirm?token=${encodeURIComponent(token)}`;
export const unsubscribeUrl = (site: string, token: string) =>
  `${site.replace(/\/$/, "")}/subscribe/unsubscribe?token=${encodeURIComponent(token)}`;
/** Target of the RFC 8058 one-click header. */
export const oneClickUrl = (site: string, token: string) =>
  `${site.replace(/\/$/, "")}/api/subscribers/unsubscribe?token=${encodeURIComponent(token)}`;

export function buildConfirmationEmail(o: Base & { confirmLink: string }): OutgoingEmail {
  const text = `Confirm your email to hear from ${o.siteName} when something new ships.\n\nConfirm: ${o.confirmLink}\n\nThis link works for 48 hours. If you didn't ask for this, ignore this email and nothing will happen; you will not be added.`;
  const html = wrap(
    `<p>Confirm your email to hear from <strong>${escapeHtml(o.siteName)}</strong> when something new ships.</p>${button(o.confirmLink, "Confirm my email")}<p style="color:#5f6878;font-size:13px">This link works for 48 hours. If you didn't ask for this, ignore this email and nothing will happen; you will not be added.</p>`,
  );
  return {
    from: o.from,
    to: [o.to],
    subject: `Confirm your email for ${oneLine(o.siteName, 60)}`,
    text,
    html,
  };
}

export type UpdateEmailInput = Base & {
  kind: "project" | "experience";
  title: string;
  summary?: string;
  meta?: string; // category for a project, "Company · dates" for a role
  link: string;
  unsubscribeLink: string;
  oneClickLink: string;
};

export function buildUpdateEmail(o: UpdateEmailInput): OutgoingEmail {
  const what = o.kind === "project" ? "a new project" : "a new role";
  const title = oneLine(o.title, 160);
  const summary = o.summary ? oneLine(o.summary, 400) : "";
  const cta = o.kind === "project" ? "View the project" : "See the experience";
  const text = `${o.siteName} published ${what}: ${title}\n${o.meta ? `${oneLine(o.meta, 120)}\n` : ""}${summary ? `\n${summary}\n` : ""}\n${cta}: ${o.link}\n\n---\nYou're receiving this because you subscribed to updates. Unsubscribe: ${o.unsubscribeLink}`;
  const html = wrap(
    `<p style="margin:0 0 4px;color:#5f6878;font-size:13px">${escapeHtml(o.siteName)} published ${what}</p><h1 style="font-size:20px;margin:0 0 4px">${escapeHtml(title)}</h1>${o.meta ? `<p style="margin:0 0 12px;color:#5f6878">${escapeHtml(oneLine(o.meta, 120))}</p>` : ""}${summary ? `<p>${escapeHtml(summary)}</p>` : ""}${button(o.link, cta)}<hr style="border:none;border-top:1px solid #e2e4ea;margin:24px 0"><p style="color:#5f6878;font-size:13px">You're receiving this because you subscribed to updates. <a href="${escapeHtml(o.unsubscribeLink)}">Unsubscribe</a></p>`,
  );
  const headers: Record<string, string> = { "List-Unsubscribe": `<${o.oneClickLink}>` };
  // One-click unsubscribe needs HTTPS (mail providers require it); plain http only happens in local development.
  if (o.oneClickLink.startsWith("https://"))
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  return {
    from: o.from,
    to: [o.to],
    subject: `${o.kind === "project" ? "New project" : "New role"}: ${title}`
      .replace(/[\r\n]+/g, " ")
      .slice(0, 150),
    text,
    html,
    headers,
  };
}
