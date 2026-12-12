/**
 * Event names and guards, kept free of zod on purpose: the browser tracker imports this file, and zod is ~40 KB
 * that every visitor would otherwise download. schemas.ts re-exports everything here for server code and tests.
 */
/** Events the browser may send. Conversion events (cv_view, cv_download, contact_submit, subscriber_signup) are server-only. */
export const CLIENT_EVENTS = [
  "github_click",
  "linkedin_click",
  "email_click",
  "whatsapp_click",
  "project_live_click",
  "project_github_click",
] as const;
export const SERVER_EVENTS = [
  "cv_view",
  "cv_download",
  "project_view",
  "contact_submit",
  "subscriber_signup",
] as const;
export type ClientEventName = (typeof CLIENT_EVENTS)[number];
export type EventName = ClientEventName | (typeof SERVER_EVENTS)[number];
export const isClientEvent = (n: unknown): n is ClientEventName =>
  typeof n === "string" && (CLIENT_EVENTS as readonly string[]).includes(n);

