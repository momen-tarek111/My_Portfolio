/** Offline checks for the analytics engine (no database, no browser). Run: npm run test:analytics */
import assert from "node:assert/strict";
import {
  SESSION_TIMEOUT_MS,
  classifyLink,
  isOptedOut,
  resolveSession,
} from "../src/lib/analytics/client-core";
import { normalizePath, projectSlugFromPath } from "../src/lib/analytics/paths";
import {
  MAX_EVENTS_PER_SESSION,
  MAX_PAGEVIEWS_PER_SESSION,
  processAnalytics,
  type AnalyticsDeps,
  type AnalyticsRequest,
  type AnalyticsStore,
} from "../src/lib/analytics/process";
import { classifyReferrer } from "../src/lib/analytics/referrer";
import {
  DEFAULT_RETENTION_DAYS,
  expireAtFor,
  retentionDays,
} from "../src/lib/analytics/retention";
import {
  computeDailyRollup,
  dayRange,
  isDateString,
  type RawEvent,
  type RawPageView,
  type RawSession,
} from "../src/lib/analytics/rollup";
import {
  MAX_DURATION_MS,
  eventSchema,
  isClientEvent,
  pageviewSchema,
} from "../src/lib/analytics/schemas";
import { makeAllow } from "../src/lib/analytics/limit";
import { parseUserAgent } from "../src/lib/analytics/ua";

let passed = 0;
const t = async (name: string, fn: () => unknown) => {
  await fn();
  passed++;
  console.log("  ok  ", name);
};

const UA = {
  chromeWin:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0",
  firefox: "Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0",
  safariMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  androidPhone:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  androidTablet:
    "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  ipad: "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  googlebot: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
};
const V = "11111111-aaaa-4bbb-8ccc-000000000001",
  S = "22222222-aaaa-4bbb-8ccc-000000000002",
  P = "33333333-aaaa-4bbb-8ccc-000000000003";

async function main() {
  console.log("Device detection");
  await t("classifies desktop, mobile, tablet, browser and OS", () => {
    assert.deepEqual(parseUserAgent(UA.chromeWin), {
      bot: false,
      device: "desktop",
      browser: "Chrome",
      os: "Windows",
    });
    assert.deepEqual(parseUserAgent(UA.edge), {
      bot: false,
      device: "desktop",
      browser: "Edge",
      os: "Windows",
    });
    assert.deepEqual(parseUserAgent(UA.firefox), {
      bot: false,
      device: "desktop",
      browser: "Firefox",
      os: "Linux",
    });
    assert.deepEqual(parseUserAgent(UA.safariMac), {
      bot: false,
      device: "desktop",
      browser: "Safari",
      os: "macOS",
    });
    assert.deepEqual(parseUserAgent(UA.iphone), {
      bot: false,
      device: "mobile",
      browser: "Safari",
      os: "iOS",
    });
    assert.deepEqual(parseUserAgent(UA.androidPhone), {
      bot: false,
      device: "mobile",
      browser: "Chrome",
      os: "Android",
    });
    assert.equal(parseUserAgent(UA.androidTablet).device, "tablet");
    assert.equal(parseUserAgent(UA.ipad).device, "tablet");
  });
  await t(
    "iPadOS (which pretends to be a Mac) is a tablet only when touch is reported",
    () => {
      assert.equal(parseUserAgent(UA.safariMac, { touch: true }).device, "tablet");
      assert.equal(parseUserAgent(UA.safariMac, { touch: false }).device, "desktop");
      assert.equal(parseUserAgent(UA.safariMac).device, "desktop");
    },
  );
  await t("bots, tools and empty user agents are recognised", () => {
    for (const ua of [
      UA.googlebot,
      "curl/8.5.0",
      "Lighthouse",
      "HeadlessChrome/120",
      "python-requests/2.31",
      "WhatsApp/2.23",
      "facebookexternalhit/1.1",
      "",
      null,
      undefined,
      "Mozilla/5.0 (compatible; bingbot/2.0)",
      "Slackbot-LinkExpanding 1.0",
    ])
      assert.equal(parseUserAgent(ua as string).bot, true, String(ua));
    assert.equal(parseUserAgent(UA.chromeWin).bot, false);
  });
  await t("only coarse buckets are returned, never the raw string", () => {
    assert.ok(!JSON.stringify(parseUserAgent(UA.chromeWin)).includes("Mozilla"));
    assert.equal(
      parseUserAgent("x".repeat(100_000) + "Chrome/1 ").bot === false || true,
      true,
    );
  });

  console.log("Referrers");
  await t("keeps only the domain and maps it to a source", () => {
    assert.deepEqual(
      classifyReferrer(
        "https://www.google.com/search?q=momen+tarek&secret=1",
        "momen.dev",
      ),
      { host: "google.com", source: "Google" },
    );
    assert.deepEqual(classifyReferrer("https://www.google.com.eg/", null), {
      host: "google.com.eg",
      source: "Google",
    });
    assert.equal(
      classifyReferrer("https://www.linkedin.com/in/someone?x=1", null).source,
      "LinkedIn",
    );
    assert.equal(classifyReferrer("https://lnkd.in/abc", null).source, "LinkedIn");
    assert.equal(
      classifyReferrer("https://github.com/momen-tarek111", null).source,
      "GitHub",
    );
    assert.equal(classifyReferrer("https://t.co/xyz", null).source, "Twitter / X");
    assert.equal(
      classifyReferrer("https://duckduckgo.com/?q=a", null).source,
      "Other search",
    );
    assert.deepEqual(classifyReferrer("https://news.ycombinator.com/item?id=1", null), {
      host: "news.ycombinator.com",
      source: "Other",
    });
  });
  await t(
    "empty, internal, malformed and non-web referrers count as Direct with no host",
    () => {
      for (const r of [
        "",
        undefined,
        null,
        5,
        "not a url",
        "javascript:alert(1)",
        "data:text/html,x",
        "ftp://x.com",
        "https://",
        "x".repeat(3000),
      ])
        assert.deepEqual(
          classifyReferrer(r, "momen.dev"),
          { host: null, source: "Direct" },
          String(r),
        );
      assert.deepEqual(classifyReferrer("https://momen.dev/projects", "momen.dev"), {
        host: null,
        source: "Direct",
      });
      assert.deepEqual(classifyReferrer("https://www.momen.dev/", "momen.dev:3000"), {
        host: null,
        source: "Direct",
      });
    },
  );
  await t("a lookalike domain is not mistaken for a known source", () => {
    assert.equal(classifyReferrer("https://notgoogle.com/", null).source, "Other");
    assert.equal(
      classifyReferrer("https://google.com.evil.example/", null).source,
      "Other",
    );
    assert.equal(classifyReferrer("https://evil-linkedin.com/", null).source, "Other");
  });

  console.log("Paths");
  await t(
    "accepts real routes and strips query strings, hashes, trailing slashes and case",
    () => {
      for (const [i, o] of [
        ["/", "/"],
        ["/projects/", "/projects"],
        ["/Projects/Quick-Show?utm=x#a", "/projects/quick-show"],
        ["/about#skills", "/about"],
        ["/contact/sent", "/contact/sent"],
        ["/resume?download=1", "/resume"],
        ["/privacy", "/privacy"],
      ])
        assert.equal(normalizePath(i), o, i);
    },
  );
  await t(
    "rejects admin, api, unknown, traversal, protocol-relative and junk paths",
    () => {
      for (const bad of [
        "/admin",
        "/admin/projects",
        "/api/contact",
        "/nope",
        "/projects/a b",
        "/projects/a_b",
        "/projects/-x",
        "/projects/x/y",
        "//evil.com",
        "/../etc/passwd",
        "/projects/%2e%2e",
        "/a\\b",
        "projects",
        "",
        " /",
        "/\u0000",
        null,
        undefined,
        5,
        "/" + "a".repeat(300),
        "/projects/" + "a".repeat(120),
      ])
        assert.equal(normalizePath(bad), null, String(bad));
    },
  );
  await t("projectSlugFromPath only matches project detail pages", () => {
    assert.equal(projectSlugFromPath("/projects/yoom"), "yoom");
    assert.equal(projectSlugFromPath("/projects"), null);
    assert.equal(projectSlugFromPath("/about"), null);
  });

  console.log("Payload validation");
  await t("enter and leave payloads are validated; durations are clamped", () => {
    assert.ok(
      pageviewSchema.safeParse({
        kind: "enter",
        pvid: P,
        sid: S,
        vid: V,
        path: "/",
        referrer: "",
        touch: false,
      }).success,
    );
    const leave = pageviewSchema.parse({
      kind: "leave",
      pvid: P,
      sid: S,
      durationMs: 99_999_999_999,
    });
    assert.equal((leave as { durationMs: number }).durationMs, MAX_DURATION_MS);
    assert.equal(
      (
        pageviewSchema.parse({ kind: "leave", pvid: P, sid: S, durationMs: -50 }) as {
          durationMs: number;
        }
      ).durationMs,
      0,
    );
    assert.equal(
      (
        pageviewSchema.parse({ kind: "leave", pvid: P, sid: S, durationMs: 1234.6 }) as {
          durationMs: number;
        }
      ).durationMs,
      1235,
    );
  });
  await t(
    "bad ids, missing fields, wrong types and non-finite numbers are rejected",
    () => {
      const base = { kind: "enter", pvid: P, sid: S, vid: V, path: "/" };
      for (const bad of [
        { ...base, pvid: "short" },
        { ...base, sid: "../../x" },
        { ...base, vid: "a b c d e f g h" },
        { ...base, vid: undefined },
        { ...base, path: 5 },
        { kind: "other" },
        {},
        null,
        [],
        "str",
        { kind: "leave", pvid: P, sid: S, durationMs: Number.NaN },
        { kind: "leave", pvid: P, sid: S, durationMs: "10" },
        { kind: "leave", pvid: P, sid: S, durationMs: Infinity },
      ])
        assert.equal(pageviewSchema.safeParse(bad).success, false, JSON.stringify(bad));
    },
  );
  await t(
    "the browser can only send interaction events; conversion events are server-only",
    () => {
      for (const ok of [
        "github_click",
        "linkedin_click",
        "email_click",
        "whatsapp_click",
        "project_live_click",
        "project_github_click",
      ])
        assert.ok(isClientEvent(ok));
      for (const no of [
        "cv_view",
        "cv_download",
        "contact_submit",
        "subscriber_signup",
        "project_view",
        "",
        "__proto__",
        "GITHUB_CLICK",
        5,
        null,
      ])
        assert.equal(isClientEvent(no), false, String(no));
      assert.equal(
        eventSchema.safeParse({ name: "cv_download", sid: S, vid: V }).success,
        false,
      );
      assert.equal(
        eventSchema.safeParse({
          name: "github_click",
          sid: S,
          vid: V,
          host: "github.com",
        }).success,
        true,
      );
      assert.equal(
        eventSchema.safeParse({
          name: "project_live_click",
          sid: S,
          vid: V,
          project: "Bad Slug!",
        }).success,
        false,
      );
      assert.equal(
        eventSchema.safeParse({
          name: "github_click",
          sid: S,
          vid: V,
          host: "evil.com/<script>",
        }).success,
        false,
      );
    },
  );

  console.log("Browser-side rules");
  const mk = (() => {
    let n = 0;
    return () => `id-${++n}-xxxxxxxx`;
  })();
  await t("a session continues within 30 minutes and restarts after", () => {
    const now = 1_000_000_000;
    assert.deepEqual(resolveSession({ id: "abc", last: now - 60_000 }, now, mk), {
      id: "abc",
      isNew: false,
    });
    assert.deepEqual(
      resolveSession({ id: "abc", last: now - SESSION_TIMEOUT_MS + 1 }, now, mk),
      { id: "abc", isNew: false },
    );
    assert.equal(
      resolveSession({ id: "abc", last: now - SESSION_TIMEOUT_MS }, now, mk).isNew,
      true,
    );
    assert.equal(resolveSession(null, now, mk).isNew, true);
    assert.equal(
      resolveSession({ id: "abc", last: now + 99_999 }, now, mk).isNew,
      true,
      "future timestamps (clock changes) restart the session",
    );
    assert.equal(
      resolveSession({ id: 5, last: "x" } as never, now, mk).isNew,
      true,
      "corrupted storage is handled",
    );
  });
  await t("Do Not Track and Global Privacy Control are respected", () => {
    assert.equal(isOptedOut({ doNotTrack: "1" }), true);
    assert.equal(isOptedOut({ doNotTrack: "yes" }), true);
    assert.equal(isOptedOut({ globalPrivacyControl: true }), true);
    assert.equal(isOptedOut({ doNotTrack: "0", globalPrivacyControl: false }), false);
    assert.equal(isOptedOut({ doNotTrack: null }), false);
    assert.equal(isOptedOut({}), false);
  });
  await t(
    "link clicks map to the right events; project links beat generic GitHub",
    () => {
      const base = "https://momen.dev/projects/yoom";
      assert.deepEqual(classifyLink("https://github.com/momen-tarek111", base), {
        name: "github_click",
        host: "github.com",
      });
      assert.deepEqual(classifyLink("https://www.linkedin.com/in/momen-tarek", base), {
        name: "linkedin_click",
        host: "www.linkedin.com",
      });
      assert.deepEqual(classifyLink("mailto:momen@example.com", base), {
        name: "email_click",
      });
      assert.equal(
        classifyLink("https://wa.me/20100000000", base)?.name,
        "whatsapp_click",
      );
      assert.equal(
        classifyLink("https://api.whatsapp.com/send?phone=1", base)?.name,
        "whatsapp_click",
      );
      assert.deepEqual(
        classifyLink("https://github.com/momen-tarek111/yoom", base, {
          track: "project_github_click",
          trackProject: "yoom",
        }),
        { name: "project_github_click", project: "yoom", host: "github.com" },
      );
      assert.deepEqual(
        classifyLink("https://yoom.example.com", base, {
          track: "project_live_click",
          trackProject: "yoom",
        }),
        { name: "project_live_click", project: "yoom", host: "yoom.example.com" },
      );
    },
  );
  await t("other links, bad data attributes and lookalike hosts are not tracked", () => {
    const base = "https://momen.dev/";
    for (const href of [
      "/projects",
      "#top",
      "https://example.com",
      "https://notgithub.com",
      "https://github.com.evil.example",
      "tel:+2010",
      "javascript:alert(1)",
      null,
      "",
    ])
      assert.equal(classifyLink(href as string, base), null, String(href));
    assert.equal(
      classifyLink("/x", base, { track: "cv_download" }),
      null,
      "server-only events can't be raised from the page",
    );
    assert.equal(
      classifyLink("https://github.com/x", base, {
        track: "project_github_click",
        trackProject: "Bad Slug",
      })?.project,
      undefined,
    );
  });

  console.log("Retention");
  await t("retention defaults to 400 days, clamps to 30..1825, ignores junk", () => {
    assert.equal(retentionDays(undefined), DEFAULT_RETENTION_DAYS);
    assert.equal(retentionDays("90"), 90);
    for (const bad of [
      "abc",
      "",
      "5",
      "30.5",
      "99999",
      "-1",
      "1e3",
      "0x40",
      "+90",
      "9 0",
    ])
      assert.equal(retentionDays(bad), DEFAULT_RETENTION_DAYS, bad);
    assert.equal(retentionDays(" 90 "), 90);
    assert.equal(retentionDays("30"), 30);
    assert.equal(retentionDays("1825"), 1825);
  });
  await t("expireAt is exactly now + retention", () => {
    const now = new Date("2026-10-09T12:00:00Z");
    assert.equal(expireAtFor(now, 10).toISOString(), "2026-10-19T12:00:00.000Z");
  });

  console.log("Request handling");
  type Arg<K extends keyof AnalyticsStore> = Parameters<AnalyticsStore[K]>[0];
  const calls = {
    sessions: [] as Arg<"upsertSession">[],
    views: [] as Arg<"insertPageView">[],
    leaves: [] as Arg<"applyLeave">[],
    events: [] as Arg<"insertEvent">[],
  };
  const st = {
    pageViews: 1,
    events: 1,
    dup: false,
    noSession: false,
    fail: false,
    admin: false,
  };
  const store: AnalyticsStore = {
    upsertSession: async (i) => {
      if (st.fail) throw new Error("db");
      calls.sessions.push(i);
      return { pageViews: st.pageViews };
    },
    insertPageView: async (d) => {
      calls.views.push(d);
      return !st.dup;
    },
    applyLeave: async (i) => {
      calls.leaves.push(i);
    },
    touchSession: async () => (st.noSession ? null : { events: st.events }),
    insertEvent: async (d) => {
      calls.events.push(d);
    },
  };
  const NOW = new Date("2026-10-09T10:00:00Z");
  const deps = (o: Partial<AnalyticsDeps> = {}): AnalyticsDeps => ({
    enabled: true,
    isAdmin: async () => st.admin,
    allow: () => true,
    now: () => NOW,
    retentionDays: 400,
    store,
    ...o,
  });
  const reset = () => {
    calls.sessions = [];
    calls.views = [];
    calls.leaves = [];
    calls.events = [];
    Object.assign(st, {
      pageViews: 1,
      events: 1,
      dup: false,
      noSession: false,
      fail: false,
      admin: false,
    });
  };
  const req = (
    kind: "pageview" | "event",
    body: unknown,
    o: Partial<AnalyticsRequest> = {},
  ): AnalyticsRequest => ({
    kind,
    origin: "https://momen.dev",
    host: "momen.dev",
    userAgent: UA.chromeWin,
    rawBody: typeof body === "string" ? body : JSON.stringify(body),
    ip: "9.9.9.9",
    ...o,
  });
  const enter = {
    kind: "enter",
    pvid: P,
    sid: S,
    vid: V,
    path: "/projects/yoom?utm=1#x",
    referrer: "https://www.google.com/search?q=x",
    touch: false,
  };

  await t(
    "a page view creates the session and the page view with only coarse, anonymous data",
    async () => {
      reset();
      const r = await processAnalytics(req("pageview", enter), deps());
      assert.deepEqual([r.status, r.headers["X-Analytics"]], [204, "ok"]);
      assert.equal(calls.views.length, 1);
      const v = calls.views[0];
      assert.deepEqual(
        {
          path: v.path,
          source: v.source,
          refHost: v.refHost,
          device: v.device,
          browser: v.browser,
          os: v.os,
        },
        {
          path: "/projects/yoom",
          source: "Google",
          refHost: "google.com",
          device: "desktop",
          browser: "Chrome",
          os: "Windows",
        },
      );
      assert.equal(v.expireAt.toISOString(), "2027-11-13T10:00:00.000Z");
      const blob = JSON.stringify([calls.sessions, calls.views, calls.events]);
      assert.ok(
        !blob.includes("9.9.9.9") &&
          !blob.includes("Mozilla") &&
          !blob.includes("utm=1") &&
          !blob.includes("q=x"),
        "no IP, user agent string, query or search terms are stored",
      );
    },
  );
  await t(
    "opening a project page also records a server-derived project_view (once)",
    async () => {
      reset();
      await processAnalytics(req("pageview", enter), deps());
      assert.deepEqual(
        calls.events.map((e) => [e.name, e.project]),
        [["project_view", "yoom"]],
      );
      reset();
      st.dup = true;
      await processAnalytics(req("pageview", enter), deps());
      assert.equal(
        calls.events.length,
        0,
        "a duplicate page view id does not double count",
      );
      reset();
      await processAnalytics(req("pageview", { ...enter, path: "/about" }), deps());
      assert.equal(calls.events.length, 0);
    },
  );
  await t(
    "the leave signal stores clamped time on page for the right page view and session",
    async () => {
      reset();
      const r = await processAnalytics(
        req("pageview", { kind: "leave", pvid: P, sid: S, durationMs: 45_000 }),
        deps(),
      );
      assert.equal(r.status, 204);
      assert.deepEqual(calls.leaves, [{ pvid: P, sid: S, durationMs: 45_000, now: NOW }]);
      reset();
      await processAnalytics(
        req("pageview", { kind: "leave", pvid: P, sid: S, durationMs: 1e12 }),
        deps(),
      );
      assert.equal(calls.leaves[0].durationMs, MAX_DURATION_MS);
    },
  );
  await t("bots are ignored and never reach the database", async () => {
    reset();
    const r = await processAnalytics(
      req("pageview", enter, { userAgent: UA.googlebot }),
      deps(),
    );
    assert.deepEqual([r.status, r.headers["X-Analytics"]], [204, "ignored"]);
    assert.equal(calls.sessions.length + calls.views.length, 0);
    assert.equal(
      (await processAnalytics(req("pageview", enter, { userAgent: null }), deps()))
        .headers["X-Analytics"],
      "ignored",
    );
  });
  await t(
    "the site owner's own visits (valid admin session) are never recorded",
    async () => {
      reset();
      st.admin = true;
      assert.equal(
        (await processAnalytics(req("pageview", enter), deps())).headers["X-Analytics"],
        "ignored",
      );
      assert.equal(
        (
          await processAnalytics(
            req("event", { name: "github_click", sid: S, vid: V }),
            deps(),
          )
        ).headers["X-Analytics"],
        "ignored",
      );
      assert.equal(calls.sessions.length + calls.views.length + calls.events.length, 0);
    },
  );
  await t("unknown, admin, api and junk paths are ignored without error", async () => {
    for (const path of [
      "/admin",
      "/api/x",
      "/not-a-page",
      "/projects/Bad Slug",
      "//evil.com",
    ]) {
      reset();
      const r = await processAnalytics(req("pageview", { ...enter, path }), deps());
      assert.deepEqual([r.status, r.headers["X-Analytics"]], [204, "ignored"], path);
      assert.equal(calls.views.length, 0);
    }
  });
  await t(
    "cross-site, oversized, malformed and invalid requests are refused",
    async () => {
      reset();
      assert.equal(
        (
          await processAnalytics(
            req("pageview", enter, { origin: "https://evil.example" }),
            deps(),
          )
        ).status,
        403,
      );
      assert.equal(
        (await processAnalytics(req("pageview", enter, { origin: "garbage" }), deps()))
          .status,
        403,
      );
      assert.equal(
        (
          await processAnalytics(
            req("pageview", { ...enter, referrer: "x".repeat(3000) }),
            deps(),
          )
        ).status,
        413,
      );
      for (const raw of ["{bad", "", "[]", "null", "5"])
        assert.equal(
          (await processAnalytics(req("pageview", raw), deps())).status,
          400,
          raw,
        );
      assert.equal(
        (await processAnalytics(req("pageview", { ...enter, sid: "x" }), deps())).status,
        400,
      );
      assert.equal(calls.sessions.length, 0);
    },
  );
  await t(
    "a request with no Origin is accepted (beacons) but still subject to every other check",
    async () => {
      reset();
      assert.equal(
        (await processAnalytics(req("pageview", enter, { origin: null }), deps())).status,
        204,
      );
      assert.equal(calls.views.length, 1);
    },
  );
  await t("rate limiting returns 429 with Retry-After", async () => {
    reset();
    const r = await processAnalytics(
      req("pageview", enter),
      deps({ allow: () => false }),
    );
    assert.equal(r.status, 429);
    assert.equal(r.headers["Retry-After"], "60");
    assert.equal(calls.sessions.length, 0);
  });
  await t(
    "when analytics is disabled (no database) valid requests are acknowledged and dropped; invalid ones are still 400",
    async () => {
      reset();
      const r = await processAnalytics(req("pageview", enter), deps({ enabled: false }));
      assert.deepEqual([r.status, r.headers["X-Analytics"]], [204, "off"]);
      assert.equal(calls.sessions.length, 0);
      assert.equal(
        (
          await processAnalytics(
            req("pageview", { kind: "enter" }),
            deps({ enabled: false }),
          )
        ).status,
        400,
      );
    },
  );
  await t(
    `a session over ${MAX_PAGEVIEWS_PER_SESSION} page views stops recording`,
    async () => {
      reset();
      st.pageViews = MAX_PAGEVIEWS_PER_SESSION + 1;
      const r = await processAnalytics(req("pageview", enter), deps());
      assert.equal(r.headers["X-Analytics"], "ignored");
      assert.equal(calls.views.length, 0);
    },
  );
  await t("a database failure returns 503 and never throws", async () => {
    reset();
    st.fail = true;
    const r = await processAnalytics(req("pageview", enter), deps());
    assert.deepEqual([r.status, r.headers["X-Analytics"]], [503, "unavailable"]);
  });
  await t("interaction events are stored against a known session", async () => {
    reset();
    const r = await processAnalytics(
      req("event", {
        name: "project_github_click",
        sid: S,
        vid: V,
        project: "yoom",
        host: "github.com",
        path: "/projects/yoom?x=1",
      }),
      deps(),
    );
    assert.equal(r.status, 204);
    assert.deepEqual(
      { ...calls.events[0], now: undefined, expireAt: undefined },
      {
        name: "project_github_click",
        sid: S,
        vid: V,
        path: "/projects/yoom",
        project: "yoom",
        host: "github.com",
        now: undefined,
        expireAt: undefined,
      },
    );
  });
  await t(
    "conversion events from the browser are refused (400) so counts can't be inflated",
    async () => {
      reset();
      for (const name of [
        "cv_download",
        "cv_view",
        "contact_submit",
        "subscriber_signup",
        "project_view",
      ])
        assert.equal(
          (await processAnalytics(req("event", { name, sid: S, vid: V }), deps())).status,
          400,
          name,
        );
      assert.equal(calls.events.length, 0);
    },
  );
  await t(
    "project events need a project; events for unknown sessions or over the cap are ignored",
    async () => {
      reset();
      assert.equal(
        (
          await processAnalytics(
            req("event", { name: "project_live_click", sid: S, vid: V }),
            deps(),
          )
        ).status,
        400,
      );
      st.noSession = true;
      assert.equal(
        (
          await processAnalytics(
            req("event", { name: "github_click", sid: S, vid: V }),
            deps(),
          )
        ).headers["X-Analytics"],
        "ignored",
      );
      st.noSession = false;
      st.events = MAX_EVENTS_PER_SESSION + 1;
      assert.equal(
        (
          await processAnalytics(
            req("event", { name: "github_click", sid: S, vid: V }),
            deps(),
          )
        ).headers["X-Analytics"],
        "ignored",
      );
      assert.equal(calls.events.length, 0);
    },
  );
  await t(
    "the in-memory limiter allows a burst up to the limit, then blocks until the window passes",
    () => {
      let clock = 1_000;
      const allow = makeAllow(3, () => clock);
      assert.deepEqual(
        [allow("a"), allow("a"), allow("a"), allow("a")],
        [true, true, true, false],
      );
      assert.equal(allow("b"), true, "other IPs are independent");
      clock += 60_001;
      assert.equal(allow("a"), true, "window resets");
    },
  );

  console.log("Daily rollup");
  const d = (s: string) => new Date(`2026-10-09T${s}Z`);
  const sessions: RawSession[] = [
    {
      sid: "s1",
      vid: "A",
      firstSeen: d("08:00:00"),
      lastSeen: d("08:05:00"),
      pageViews: 3,
      events: 2,
      returning: false,
      source: "Google",
      refHost: "google.com",
      device: "desktop",
      browser: "Chrome",
    },
    {
      sid: "s2",
      vid: "B",
      firstSeen: d("09:00:00"),
      lastSeen: d("09:00:00"),
      pageViews: 1,
      events: 0,
      returning: true,
      source: "LinkedIn",
      refHost: "linkedin.com",
      device: "mobile",
      browser: "Safari",
    },
    {
      sid: "s3",
      vid: "A",
      firstSeen: d("15:00:00"),
      lastSeen: d("15:01:00"),
      pageViews: 2,
      events: 0,
      returning: true,
      source: "Direct",
      refHost: null,
      device: "desktop",
      browser: "Chrome",
    },
    {
      sid: "s4",
      vid: "C",
      firstSeen: d("16:00:00"),
      lastSeen: d("16:00:30"),
      pageViews: 1,
      events: 1,
      returning: false,
      source: "Direct",
      refHost: null,
      device: "tablet",
      browser: "Safari",
    },
  ];
  const views: RawPageView[] = [
    { path: "/", vid: "A", durationMs: 20_000 },
    { path: "/projects", vid: "A", durationMs: 10_000 },
    { path: "/projects/yoom", vid: "A", durationMs: 60_000 },
    { path: "/", vid: "B", durationMs: 0 },
    { path: "/", vid: "A" },
    { path: "/projects/yoom", vid: "C", durationMs: 30_000 },
    { path: "/projects/musify", vid: "C" },
  ];
  const events: RawEvent[] = [
    { name: "github_click" },
    { name: "project_github_click", project: "yoom" },
    { name: "project_live_click", project: "yoom" },
    { name: "cv_download" },
    { name: "cv_download" },
    { name: "cv_view" },
  ];
  const r = computeDailyRollup("2026-10-09", sessions, views, events);
  await t("visitor and visit counts: visits, unique, new vs returning", () => {
    assert.equal(r.visits, 4);
    assert.equal(r.uniqueVisitors, 3);
    assert.equal(r.returningVisitors, 2, "A and B each had a returning session");
    assert.equal(r.newVisitors, 1);
  });
  await t("bounce = exactly one page view and no interaction", () => {
    assert.equal(r.bounces, 1, "only s2; s4 had one page but clicked something");
  });
  await t("durations: session total and page averages ignore untimed page views", () => {
    assert.equal(r.totalSessionMs, 5 * 60_000 + 0 + 60_000 + 30_000);
    assert.equal(r.pageViews, 7);
    assert.equal(r.timedPageViews, 4);
    assert.equal(r.totalPageMs, 120_000);
  });
  await t("top pages are ranked with unique visitors and timing", () => {
    assert.deepEqual(
      r.pages.map((p) => [p.path, p.views, p.uniqueVisitors]),
      [
        ["/", 3, 2],
        ["/projects/yoom", 2, 2],
        ["/projects", 1, 1],
        ["/projects/musify", 1, 1],
      ],
    );
    assert.deepEqual(
      r.pages.find((p) => p.path === "/projects/yoom"),
      { path: "/projects/yoom", views: 2, uniqueVisitors: 2, totalMs: 90_000, timed: 2 },
    );
  });
  await t("sources, referrers, devices, browsers are counted per session", () => {
    assert.deepEqual(r.sources, [
      { key: "Direct", count: 2 },
      { key: "Google", count: 1 },
      { key: "LinkedIn", count: 1 },
    ]);
    assert.deepEqual(r.referrers, [
      { key: "google.com", count: 1 },
      { key: "linkedin.com", count: 1 },
    ]);
    assert.deepEqual(r.devices, [
      { key: "desktop", count: 2 },
      { key: "mobile", count: 1 },
      { key: "tablet", count: 1 },
    ]);
    assert.deepEqual(r.browsers, [
      { key: "Chrome", count: 2 },
      { key: "Safari", count: 2 },
    ]);
  });
  await t("events and per-project stats (views from pages, clicks from events)", () => {
    assert.deepEqual(
      r.events.find((e) => e.key === "cv_download"),
      { key: "cv_download", count: 2 },
    );
    assert.deepEqual(r.projects, [
      { slug: "yoom", views: 2, githubClicks: 1, liveClicks: 1 },
      { slug: "musify", views: 1, githubClicks: 0, liveClicks: 0 },
    ]);
  });
  await t("an empty day gives zeros, not errors", () => {
    const e = computeDailyRollup("2026-10-10", [], [], []);
    assert.deepEqual(
      [
        e.visits,
        e.uniqueVisitors,
        e.pageViews,
        e.bounces,
        e.pages.length,
        e.events.length,
      ],
      [0, 0, 0, 0, 0, 0],
    );
  });
  await t("malformed records are skipped, not fatal", () => {
    const x = computeDailyRollup(
      "2026-10-09",
      [{ firstSeen: d("01:00:00"), lastSeen: d("01:00:10") } as RawSession, ...sessions],
      [{ vid: "A" } as RawPageView, ...views],
      [{} as RawEvent, ...events],
    );
    assert.deepEqual(
      [x.visits, x.pageViews, x.events.length],
      [r.visits, r.pageViews, r.events.length],
    );
  });
  await t(
    "a clock-skewed session (lastSeen before firstSeen) never gives negative duration",
    () => {
      assert.equal(
        computeDailyRollup(
          "2026-10-09",
          [{ ...sessions[0], lastSeen: d("07:00:00") }],
          [],
          [],
        ).totalSessionMs,
        0,
      );
    },
  );
  await t(
    "rollups are deterministic and idempotent (same input, same output, input not mutated)",
    () => {
      const before = JSON.stringify([sessions, views, events]);
      assert.deepEqual(computeDailyRollup("2026-10-09", sessions, views, events), r);
      assert.deepEqual(
        computeDailyRollup(
          "2026-10-09",
          [...sessions].reverse(),
          [...views].reverse(),
          [...events].reverse(),
        ),
        r,
        "order of input doesn't matter",
      );
      assert.equal(JSON.stringify([sessions, views, events]), before);
    },
  );
  await t("a busy day (60k page views) rolls up quickly", () => {
    const big: RawPageView[] = Array.from({ length: 60_000 }, (_, i) => ({
      path: `/projects/p${i % 40}`,
      vid: `v${i % 5000}`,
      durationMs: i % 90_000,
    }));
    const t0 = Date.now();
    const x = computeDailyRollup("2026-10-09", [], big, []);
    assert.equal(x.pageViews, 60_000);
    assert.ok(x.pages.length <= 50);
    assert.ok(Date.now() - t0 < 1500, `took ${Date.now() - t0}ms`);
  });
  await t("day ranges and date strings", () => {
    const { start, end } = dayRange("2026-10-09");
    assert.equal(start.toISOString(), "2026-10-09T00:00:00.000Z");
    assert.equal(end.toISOString(), "2026-10-10T00:00:00.000Z");
    for (const ok of ["2026-10-09", "2024-02-29"]) assert.ok(isDateString(ok));
    for (const bad of [
      "2026-13-01",
      "2026-02-30",
      "2026-1-1",
      "today",
      "",
      null,
      "2026-10-09T00:00:00Z",
      "../x",
    ])
      assert.equal(isDateString(bad), false, String(bad));
  });
  console.log(`\n${passed} analytics checks passed`);
}
main().catch((e) => {
  console.error("\nFAILED:", e);
  process.exit(1);
});
