import { classifyReferrer, type Source } from "./referrer";
import { normalizePath, projectSlugFromPath } from "./paths";
import { eventSchema, pageviewSchema } from "./schemas";
import { expireAtFor } from "./retention";
import { parseUserAgent, type Device } from "./ua";

/** Framework-free handler for POST /api/analytics/{pageview,event}. Every decision lives here so it can be tested. */
export const MAX_BODY_BYTES = 2_000;
export const MAX_PAGEVIEWS_PER_SESSION = 300;
export const MAX_EVENTS_PER_SESSION = 200;

export type AnalyticsRequest = {
  kind: "pageview" | "event";
  origin: string | null;
  host: string | null;
  userAgent: string | null;
  rawBody: string;
  ip: string;
};
export type Reply = { status: number; headers: Record<string, string> };

export type AnalyticsStore = {
  upsertSession(i: {
    sid: string;
    vid: string;
    now: Date;
    path: string;
    source: Source;
    refHost: string | null;
    device: Device;
    browser: string;
    os: string;
    expireAt: Date;
  }): Promise<{ pageViews: number }>;
  insertPageView(d: {
    pvid: string;
    sid: string;
    vid: string;
    path: string;
    source: Source;
    refHost: string | null;
    device: Device;
    browser: string;
    os: string;
    now: Date;
    expireAt: Date;
  }): Promise<boolean>;
  applyLeave(i: {
    pvid: string;
    sid: string;
    durationMs: number;
    now: Date;
  }): Promise<void>;
  touchSession(i: { sid: string; now: Date }): Promise<{ events: number } | null>;
  insertEvent(d: {
    name: string;
    sid?: string;
    vid?: string;
    path?: string;
    project?: string;
    host?: string;
    now: Date;
    expireAt: Date;
  }): Promise<void>;
};

export type AnalyticsDeps = {
  enabled: boolean;
  isAdmin: () => Promise<boolean>;
  allow: (ip: string) => boolean;
  now: () => Date;
  retentionDays: number;
  store: AnalyticsStore;
};

const done = (status: number, tag: string): Reply => ({
  status,
  headers: { "X-Analytics": tag },
});
const OK = done(204, "ok");
const IGNORED = done(204, "ignored");

export async function processAnalytics(
  req: AnalyticsRequest,
  deps: AnalyticsDeps,
): Promise<Reply> {
  // Cross-site posts are refused; a missing Origin (some beacons) is allowed because every later check still applies.
  if (req.origin) {
    let same = false;
    try {
      same = new URL(req.origin).host === req.host;
    } catch {}
    if (!same) return done(403, "forbidden");
  }
  if (Buffer.byteLength(req.rawBody) > MAX_BODY_BYTES) return done(413, "too-large");
  if (!deps.allow(req.ip))
    return {
      status: 429,
      headers: { "X-Analytics": "rate-limited", "Retry-After": "60" },
    };

  const ua = parseUserAgent(req.userAgent);
  if (ua.bot) return IGNORED;

  let body: unknown;
  try {
    body = JSON.parse(req.rawBody);
  } catch {
    return done(400, "invalid");
  }
  const now = deps.now();
  const expireAt = expireAtFor(now, deps.retentionDays);

  try {
    if (req.kind === "pageview") {
      const parsed = pageviewSchema.safeParse(body);
      if (!parsed.success) return done(400, "invalid");
      if (!deps.enabled) return done(204, "off");
      if (await deps.isAdmin()) return IGNORED; // never count the site owner's own visits
      const p = parsed.data;

      if (p.kind === "leave") {
        await deps.store.applyLeave({
          pvid: p.pvid,
          sid: p.sid,
          durationMs: p.durationMs,
          now,
        });
        return OK;
      }
      const path = normalizePath(p.path);
      if (!path) return IGNORED;
      const device = parseUserAgent(req.userAgent, { touch: p.touch }).device;
      const ref = classifyReferrer(p.referrer, req.host);
      const base = {
        sid: p.sid,
        vid: p.vid,
        path,
        source: ref.source,
        refHost: ref.host,
        device,
        browser: ua.browser,
        os: ua.os,
      };
      const { pageViews } = await deps.store.upsertSession({ ...base, now, expireAt });
      if (pageViews > MAX_PAGEVIEWS_PER_SESSION) return IGNORED;
      const created = await deps.store.insertPageView({
        ...base,
        pvid: p.pvid,
        now,
        expireAt,
      });
      if (created) {
        const project = projectSlugFromPath(path);
        if (project)
          await deps.store.insertEvent({
            name: "project_view",
            sid: p.sid,
            vid: p.vid,
            path,
            project,
            now,
            expireAt,
          });
      }
      return OK;
    }

    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) return done(400, "invalid");
    const e = parsed.data;
    if (e.name.startsWith("project_") && !e.project) return done(400, "invalid");
    if (!deps.enabled) return done(204, "off");
    if (await deps.isAdmin()) return IGNORED;
    const session = await deps.store.touchSession({ sid: e.sid, now });
    if (!session || session.events > MAX_EVENTS_PER_SESSION) return IGNORED; // unknown session or over the cap
    const path = e.path === undefined ? undefined : (normalizePath(e.path) ?? undefined);
    await deps.store.insertEvent({
      name: e.name,
      sid: e.sid,
      vid: e.vid,
      path,
      project: e.project,
      host: e.host,
      now,
      expireAt,
    });
    return OK;
  } catch {
    return done(503, "unavailable");
  }
}
