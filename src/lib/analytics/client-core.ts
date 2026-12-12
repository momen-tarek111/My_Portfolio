import { type ClientEventName, isClientEvent } from "./events";

/** Browser-side rules, kept pure so they can be tested without a browser. */
export const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

export type StoredSession = { id: string; last: number } | null;

/** A session continues while activity is less than 30 minutes apart; otherwise a new one starts. */
export function resolveSession(
  stored: StoredSession,
  now: number,
  makeId: () => string,
): { id: string; isNew: boolean } {
  if (
    stored &&
    typeof stored.id === "string" &&
    Number.isFinite(stored.last) &&
    now - stored.last >= 0 &&
    now - stored.last < SESSION_TIMEOUT_MS
  )
    return { id: stored.id, isNew: false };
  return { id: makeId(), isNew: true };
}

/** Respect Do Not Track and Global Privacy Control. */
export const isOptedOut = (n: {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}) => n.doNotTrack === "1" || n.doNotTrack === "yes" || n.globalPrivacyControl === true;

const HOSTS: [RegExp, ClientEventName][] = [
  [/(^|\.)github\.com$/, "github_click"],
  [/(^|\.)linkedin\.com$/, "linkedin_click"],
  [
    /^(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|(www\.)?whatsapp\.com)$/,
    "whatsapp_click",
  ],
];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type ClickEvent = { name: ClientEventName; project?: string; host?: string };

/**
 * Decides whether a clicked link is a tracked interaction. An explicit data-track attribute wins (so project
 * links are counted as project clicks, not generic GitHub clicks); otherwise only mailto, GitHub, LinkedIn and
 * WhatsApp are recognised. Other outbound links are deliberately not tracked.
 */
export function classifyLink(
  href: string | null,
  base: string,
  data: { track?: string; trackProject?: string } = {},
): ClickEvent | null {
  if (!href) return null;
  let url: URL;
  try {
    url = new URL(href, base);
  } catch {
    return null;
  }
  const project =
    data.trackProject && SLUG.test(data.trackProject) ? data.trackProject : undefined;
  const host =
    url.protocol === "http:" || url.protocol === "https:"
      ? url.hostname.toLowerCase()
      : undefined;
  if (data.track && isClientEvent(data.track))
    return { name: data.track, ...(project && { project }), ...(host && { host }) };
  if (url.protocol === "mailto:") return { name: "email_click" };
  if (!host) return null;
  for (const [re, name] of HOSTS) if (re.test(host)) return { name, host };
  return null;
}
