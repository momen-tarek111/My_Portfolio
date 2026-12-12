/** Offline checks for the subscriber system (lifecycle, tokens, sign-up handling, emails, notifications). Run: npm run test:subscribers */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { OutgoingEmail, SendResult } from "../src/lib/contact/email";
import {
  type NewSubscriber,
  type SubscriberRecord,
  type SubscriberStore,
  CONFIRM_TTL_MS,
  RESEND_COOLDOWN_MS,
  UNCONFIRMED_PURGE_MS,
  confirmSubscription,
  requestSubscription,
  unsubscribeByToken,
} from "../src/lib/subscribers/lifecycle";
import {
  buildConfirmationEmail,
  buildUpdateEmail,
  confirmUrl,
  oneClickUrl,
  unsubscribeUrl,
} from "../src/lib/subscribers/email";
import {
  type FinishResult,
  type NotifyStore,
  type Recipient,
  MAX_RECIPIENTS,
  notifySubscribers,
} from "../src/lib/subscribers/notify";
import {
  LIMITS,
  MAX_BODY_BYTES,
  processSignup,
  type SignupDeps,
  type SignupRequest,
} from "../src/lib/subscribers/process";
import {
  originAllowed,
  readTokenRequest,
  tokenFromUrl,
} from "../src/lib/subscribers/http";
import {
  hashToken,
  isTokenShape,
  newToken,
  tokenSecret,
  unsubscribeToken,
} from "../src/lib/subscribers/tokens";
import { subscriberInput } from "../src/lib/validation/subscriber";

let passed = 0;
const t = async (name: string, fn: () => unknown) => {
  await fn();
  passed++;
  console.log("  ok  ", name);
};

const SECRET = "test-secret-that-is-long-enough";
const T0 = new Date("2026-10-30T10:00:00Z");
const after = (ms: number) => new Date(T0.getTime() + ms);

/** In-memory store with the same contract as the MongoDB one (unique email, hashed tokens). */
function memoryStore() {
  const rows = new Map<string, SubscriberRecord>();
  let n = 0;
  const find = (pred: (r: SubscriberRecord) => boolean) =>
    [...rows.values()].find(pred) ?? null;
  const store: SubscriberStore = {
    findByEmail: async (email) => find((r) => r.email === email),
    findByConfirmationHash: async (h) => find((r) => r.confirmationTokenHash === h),
    findByUnsubscribeHash: async (h) => find((r) => r.unsubscribeTokenHash === h),
    create: async (rec: NewSubscriber) => {
      if (find((r) => r.email === rec.email)) return "duplicate";
      const id = `s${++n}`;
      rows.set(id, { ...rec, id });
      return "created";
    },
    update: async (id, set, unset = []) => {
      const r = rows.get(id)!;
      Object.assign(r, set);
      for (const k of unset) delete (r as Record<string, unknown>)[k];
    },
    remove: async (id) => void rows.delete(id),
  };
  return { store, rows };
}

function memoryNotifyStore(confirmed: Recipient[]) {
  const log = new Map<string, { status: string; error?: string; id?: string }>();
  const key = (type: string, entity: string, sub: string) => `${type}:${entity}:${sub}`;
  const store: NotifyStore = {
    listConfirmed: async (limit) => confirmed.slice(0, limit),
    claim: async ({ type, entityId }, sub) => {
      const k = key(type, entityId, sub);
      const row = log.get(k);
      if (!row) {
        log.set(k, { status: "pending" });
        return true;
      }
      if (row.status === "failed" || row.status === "skipped") {
        row.status = "pending";
        return true;
      }
      return false;
    },
    finish: async ({ type, entityId }, sub, r: FinishResult) => {
      log.set(key(type, entityId, sub), {
        status: r.status,
        error: r.error,
        id: r.providerMessageId,
      });
    },
  };
  return { store, log };
}

async function main() {
  console.log("Validation");
  await t("normalizes case, spaces and hidden characters", () => {
    assert.equal(
      subscriberInput.parse({ email: "  Sara@Example.COM​ " }).email,
      "sara@example.com",
    );
  });
  await t(
    "rejects missing, malformed and overlong addresses with a plain message",
    () => {
      for (const email of [
        undefined,
        "",
        "nope",
        "a@b",
        "a b@c.com",
        `${"x".repeat(250)}@a.com`,
      ]) {
        const r = subscriberInput.safeParse({ email });
        assert.equal(r.success, false, String(email));
        if (!r.success) assert.ok(r.error.issues[0].message.length > 5);
      }
    },
  );

  console.log("Tokens");
  await t("random tokens have the expected shape and never repeat", () => {
    const a = newToken();
    assert.ok(isTokenShape(a));
    assert.notEqual(a, newToken());
  });
  await t("token shape check rejects junk, wrong lengths and non-strings", () => {
    for (const x of [
      "",
      "short",
      `${"a".repeat(42)}`,
      `${"a".repeat(44)}`,
      `${"a".repeat(42)}!`,
      null,
      5,
      {},
    ])
      assert.equal(isTokenShape(x), false);
  });
  await t(
    "the unsubscribe token is stable per email (any case) and differs per email and secret",
    () => {
      const a = unsubscribeToken("a@x.com", SECRET);
      assert.equal(a, unsubscribeToken("A@X.com", SECRET));
      assert.notEqual(a, unsubscribeToken("b@x.com", SECRET));
      assert.notEqual(a, unsubscribeToken("a@x.com", `${SECRET}-other`));
      assert.ok(isTokenShape(a));
    },
  );
  await t("hashing is deterministic, one-way looking and never equals the token", () => {
    const tok = newToken();
    assert.equal(hashToken(tok), hashToken(tok));
    assert.notEqual(hashToken(tok), tok);
    assert.match(hashToken(tok), /^[a-f0-9]{64}$/);
  });
  await t(
    "tokenSecret prefers SUBSCRIBER_SECRET, falls back to AUTH_SECRET and needs 16+ characters",
    () => {
      assert.equal(tokenSecret({ AUTH_SECRET: "x".repeat(20) }), "x".repeat(20));
      assert.equal(
        tokenSecret({ AUTH_SECRET: "x".repeat(20), SUBSCRIBER_SECRET: "y".repeat(16) }),
        "y".repeat(16),
      );
      assert.equal(tokenSecret({ AUTH_SECRET: "short" }), null);
      assert.equal(tokenSecret({}), null);
    },
  );

  console.log("Lifecycle");
  await t("a new sign-up is stored unconfirmed with hashed tokens only", async () => {
    const { store, rows } = memoryStore();
    const r = await requestSubscription(store, "a@x.com", SECRET, T0);
    assert.equal(r.outcome, "created");
    assert.ok("token" in r && isTokenShape(r.token));
    const rec = [...rows.values()][0];
    assert.equal(rec.confirmed, false);
    assert.equal(rec.confirmationTokenHash, hashToken((r as { token: string }).token));
    assert.equal(
      rec.unsubscribeTokenHash,
      hashToken(unsubscribeToken("a@x.com", SECRET)),
    );
    assert.equal(rec.confirmationExpiresAt!.getTime(), T0.getTime() + CONFIRM_TTL_MS);
    assert.equal(rec.purgeAt!.getTime(), T0.getTime() + UNCONFIRMED_PURGE_MS);
    const dump = JSON.stringify(rec);
    assert.ok(
      !dump.includes((r as { token: string }).token),
      "plaintext token not stored",
    );
    assert.ok(
      !dump.includes(unsubscribeToken("a@x.com", SECRET)),
      "plaintext unsubscribe token not stored",
    );
  });
  await t(
    "signing up again inside the cooldown sends nothing new; after it, a fresh link replaces the old one",
    async () => {
      const { store, rows } = memoryStore();
      const first = (await requestSubscription(store, "a@x.com", SECRET, T0)) as {
        token: string;
      };
      assert.equal(
        (
          await requestSubscription(
            store,
            "a@x.com",
            SECRET,
            after(RESEND_COOLDOWN_MS - 1000),
          )
        ).outcome,
        "cooldown",
      );
      const again = await requestSubscription(
        store,
        "a@x.com",
        SECRET,
        after(RESEND_COOLDOWN_MS + 1000),
      );
      assert.equal(again.outcome, "resent");
      assert.equal(rows.size, 1, "no duplicate rows");
      // the old link no longer works, the new one does
      assert.equal(
        await confirmSubscription(store, first.token, after(RESEND_COOLDOWN_MS + 2000)),
        "invalid",
      );
      assert.equal(
        await confirmSubscription(
          store,
          (again as { token: string }).token,
          after(RESEND_COOLDOWN_MS + 2000),
        ),
        "confirmed",
      );
    },
  );
  await t(
    "a concurrent duplicate insert is treated as 'cooldown', not an error",
    async () => {
      const { store } = memoryStore();
      const racing: SubscriberStore = {
        ...store,
        findByEmail: async () => null, // both requests saw nothing...
      };
      await requestSubscription(store, "a@x.com", SECRET, T0);
      assert.equal(
        (await requestSubscription(racing, "a@x.com", SECRET, T0)).outcome,
        "cooldown",
      );
    },
  );
  await t(
    "confirming marks the subscriber confirmed, clears the auto-delete and is idempotent",
    async () => {
      const { store, rows } = memoryStore();
      const { token } = (await requestSubscription(store, "a@x.com", SECRET, T0)) as {
        token: string;
      };
      assert.equal(await confirmSubscription(store, token, after(60_000)), "confirmed");
      const rec = [...rows.values()][0];
      assert.equal(rec.confirmed, true);
      assert.equal(rec.confirmedAt!.getTime(), after(60_000).getTime());
      assert.equal(rec.purgeAt, undefined, "confirmed subscribers are not auto-deleted");
      assert.equal(await confirmSubscription(store, token, after(120_000)), "already");
      assert.equal(
        rec.confirmedAt!.getTime(),
        after(60_000).getTime(),
        "second click changes nothing",
      );
    },
  );
  await t("an expired link does not confirm", async () => {
    const { store, rows } = memoryStore();
    const { token } = (await requestSubscription(store, "a@x.com", SECRET, T0)) as {
      token: string;
    };
    assert.equal(
      await confirmSubscription(store, token, after(CONFIRM_TTL_MS + 1)),
      "expired",
    );
    assert.equal([...rows.values()][0].confirmed, false);
  });
  await t(
    "unknown, malformed and non-string tokens are 'invalid' and touch nothing",
    async () => {
      const { store, rows } = memoryStore();
      await requestSubscription(store, "a@x.com", SECRET, T0);
      for (const tok of [newToken(), "nope", "", undefined, null, 42])
        assert.equal(await confirmSubscription(store, tok, T0), "invalid");
      assert.equal([...rows.values()][0].confirmed, false);
    },
  );
  await t("an already-confirmed address gets no new link", async () => {
    const { store } = memoryStore();
    const { token } = (await requestSubscription(store, "a@x.com", SECRET, T0)) as {
      token: string;
    };
    await confirmSubscription(store, token, T0);
    assert.equal(
      (await requestSubscription(store, "a@x.com", SECRET, after(CONFIRM_TTL_MS * 5)))
        .outcome,
      "already-confirmed",
    );
  });
  await t(
    "unsubscribing deletes the record; the same link then reports invalid; people can sign up again",
    async () => {
      const { store, rows } = memoryStore();
      const { token } = (await requestSubscription(store, "a@x.com", SECRET, T0)) as {
        token: string;
      };
      await confirmSubscription(store, token, T0);
      const unsub = unsubscribeToken("a@x.com", SECRET);
      assert.equal(await unsubscribeByToken(store, unsub), "removed");
      assert.equal(rows.size, 0);
      assert.equal(await unsubscribeByToken(store, unsub), "invalid");
      assert.equal(
        (await requestSubscription(store, "a@x.com", SECRET, after(1000))).outcome,
        "created",
      );
    },
  );
  await t(
    "a stranger's or another person's token cannot unsubscribe someone else",
    async () => {
      const { store, rows } = memoryStore();
      await requestSubscription(store, "a@x.com", SECRET, T0);
      assert.equal(
        await unsubscribeByToken(store, unsubscribeToken("b@x.com", SECRET)),
        "invalid",
      );
      assert.equal(
        await unsubscribeByToken(
          store,
          unsubscribeToken("a@x.com", "another-secret-value"),
        ),
        "invalid",
      );
      assert.equal(await unsubscribeByToken(store, "x"), "invalid");
      assert.equal(rows.size, 1);
    },
  );
  await t(
    "admin resend (ignoreCooldown) issues a fresh link inside the cooldown",
    async () => {
      const { store } = memoryStore();
      await requestSubscription(store, "a@x.com", SECRET, T0);
      const r = await requestSubscription(store, "a@x.com", SECRET, after(1000), {
        ignoreCooldown: true,
      });
      assert.equal(r.outcome, "resent");
    },
  );

  console.log("Sign-up request handling");
  const state = {
    registered: [] as string[],
    confirmations: [] as { email: string; token: string }[],
    limits: new Map<string, number>(),
  };
  const deps = (over: Partial<SignupDeps> = {}): SignupDeps => ({
    ready: true,
    rateLimit: async (scope, id, limit) => {
      const k = `${scope}:${id}`;
      const n = (state.limits.get(k) ?? 0) + 1;
      state.limits.set(k, n);
      return { allowed: n <= limit, retryAfterSec: 1800 };
    },
    register: async (email) => {
      state.registered.push(email);
      return { outcome: "created", token: "tok-" + email };
    },
    sendConfirmation: (email, token) => void state.confirmations.push({ email, token }),
    ...over,
  });
  const req = (body: unknown, over: Partial<SignupRequest> = {}): SignupRequest => ({
    origin: "https://site.test",
    host: "site.test",
    contentType: "application/json",
    rawBody: typeof body === "string" ? body : JSON.stringify(body),
    ip: "1.2.3.4",
    ...over,
  });
  const reset = () => {
    state.registered.length = 0;
    state.confirmations.length = 0;
    state.limits.clear();
  };

  await t(
    "a valid sign-up registers the normalized email and schedules the confirmation",
    async () => {
      reset();
      const r = await processSignup(req({ email: " Sara@Example.com " }), deps());
      assert.deepEqual([r.status, r.body], [200, { ok: true }]);
      assert.deepEqual(state.registered, ["sara@example.com"]);
      assert.deepEqual(state.confirmations, [
        { email: "sara@example.com", token: "tok-sara@example.com" },
      ]);
    },
  );
  await t("form-encoded posts (no JavaScript) work", async () => {
    reset();
    const r = await processSignup(
      req("email=a%40x.com", { contentType: "application/x-www-form-urlencoded" }),
      deps(),
    );
    assert.equal(r.status, 200);
    assert.deepEqual(state.registered, ["a@x.com"]);
  });
  await t(
    "every outcome looks identical to the visitor (no way to learn who is subscribed)",
    async () => {
      const bodies = new Set<string>();
      for (const outcome of [
        "created",
        "resent",
        "already-confirmed",
        "cooldown",
      ] as const) {
        reset();
        const r = await processSignup(
          req({ email: "a@x.com" }),
          deps({
            register: async () =>
              outcome === "created" || outcome === "resent"
                ? { outcome, token: "t" }
                : { outcome },
          }),
        );
        bodies.add(
          `${r.status}:${JSON.stringify(r.body)}:${JSON.stringify(r.headers ?? {})}`,
        );
        assert.equal(
          state.confirmations.length,
          outcome === "created" || outcome === "resent" ? 1 : 0,
        );
      }
      assert.equal(bodies.size, 1);
    },
  );
  await t("cross-site browser posts are refused; a missing Origin is not", async () => {
    reset();
    assert.equal(
      (
        await processSignup(
          req({ email: "a@x.com" }, { origin: "https://evil.test" }),
          deps(),
        )
      ).status,
      403,
    );
    assert.equal(
      (await processSignup(req({ email: "a@x.com" }, { origin: "not a url" }), deps()))
        .status,
      403,
    );
    assert.equal(
      (await processSignup(req({ email: "a@x.com" }, { origin: null }), deps())).status,
      200,
    );
    assert.deepEqual(state.registered, ["a@x.com"]);
  });
  await t(
    "oversized, malformed and non-object bodies are rejected before any work",
    async () => {
      reset();
      assert.equal(
        (
          await processSignup(
            req({ email: "a@x.com", pad: "x".repeat(MAX_BODY_BYTES) }),
            deps(),
          )
        ).status,
        413,
      );
      assert.equal((await processSignup(req("{bad"), deps())).status, 400);
      assert.equal((await processSignup(req("[1,2]"), deps())).status, 400);
      assert.equal(state.registered.length, 0);
      assert.equal(state.limits.size, 0, "limiter not even consulted");
    },
  );
  await t("the honeypot gets a fake success and nothing happens", async () => {
    reset();
    const r = await processSignup(
      req({ email: "a@x.com", website: "http://spam" }),
      deps(),
    );
    assert.deepEqual([r.status, r.body], [200, { ok: true }]);
    assert.equal(state.registered.length, 0);
    assert.equal(state.confirmations.length, 0);
  });
  await t("invalid emails get a specific 422 and are not registered", async () => {
    reset();
    for (const email of [undefined, "", "nope", 5]) {
      const r = await processSignup(req({ email }), deps());
      assert.equal(r.status, 422);
      assert.match(String(r.body.error), /email/i);
    }
    assert.equal(state.registered.length, 0);
  });
  await t("rate limits: per IP, per email and overall, with Retry-After", async () => {
    reset();
    for (let i = 0; i < LIMITS.ip.limit; i++)
      assert.equal(
        (await processSignup(req({ email: `u${i}@x.com` }), deps())).status,
        200,
      );
    const blocked = await processSignup(req({ email: "late@x.com" }), deps());
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers?.["Retry-After"], "1800");

    reset();
    for (let i = 0; i < LIMITS.email.limit; i++)
      assert.equal(
        (await processSignup(req({ email: "same@x.com" }, { ip: `9.9.9.${i}` }), deps()))
          .status,
        200,
      );
    assert.equal(
      (await processSignup(req({ email: "same@x.com" }, { ip: "9.9.9.99" }), deps()))
        .status,
      429,
    );

    reset();
    const tight = deps({
      rateLimit: async (scope) => ({
        allowed: scope !== "subscribe-all",
        retryAfterSec: 60,
      }),
    });
    assert.equal((await processSignup(req({ email: "a@x.com" }), tight)).status, 429);
  });
  await t(
    "a broken limiter fails closed (503) and a missing database or secret is a clear 503",
    async () => {
      reset();
      const broken = deps({
        rateLimit: async () => {
          throw new Error("db down");
        },
      });
      assert.equal((await processSignup(req({ email: "a@x.com" }), broken)).status, 503);
      assert.equal(
        (await processSignup(req({ email: "a@x.com" }), deps({ ready: false }))).status,
        503,
      );
      assert.equal(state.registered.length, 0);
    },
  );
  await t(
    "a registration failure is a generic 500 and the confirmation is not scheduled",
    async () => {
      reset();
      const r = await processSignup(
        req({ email: "a@x.com" }),
        deps({
          register: async () => {
            throw new Error("Mongo write failed at /srv/app");
          },
        }),
      );
      assert.equal(r.status, 500);
      assert.ok(
        !/mongo|srv|write failed/i.test(JSON.stringify(r.body)),
        JSON.stringify(r.body),
      );
      assert.equal(state.confirmations.length, 0);
    },
  );
  await t("if scheduling the email throws, the visitor still gets success", async () => {
    reset();
    const r = await processSignup(
      req({ email: "a@x.com" }),
      deps({
        sendConfirmation: () => {
          throw new Error("scheduler down");
        },
      }),
    );
    assert.equal(r.status, 200);
  });

  console.log("Request helpers");
  await t("originAllowed: same host, foreign host, junk and none", () => {
    const mk = (origin?: string) =>
      new Request("https://site.test/x", {
        method: "POST",
        headers: { host: "site.test", ...(origin ? { origin } : {}) },
      });
    assert.equal(originAllowed(mk("https://site.test")), true);
    assert.equal(originAllowed(mk("https://evil.test")), false);
    assert.equal(originAllowed(mk("junk")), false);
    assert.equal(originAllowed(mk()), true);
  });
  await t(
    "readTokenRequest: query token, form token, one-click marker, JSON, junk",
    async () => {
      const tok = newToken();
      const form = await readTokenRequest(
        new Request("https://site.test/api/subscribers/unsubscribe", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: `token=${tok}`,
        }),
      );
      assert.deepEqual([form.token, form.oneClick, form.isForm], [tok, false, true]);
      const oneClick = await readTokenRequest(
        new Request(`https://site.test/api/subscribers/unsubscribe?token=${tok}`, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: "List-Unsubscribe=One-Click",
        }),
      );
      assert.deepEqual([oneClick.token, oneClick.oneClick], [tok, true]);
      const json = await readTokenRequest(
        new Request("https://site.test/x", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token: tok }),
        }),
      );
      assert.equal(json.token, tok);
      const junk = await readTokenRequest(
        new Request("https://site.test/x?token=bad", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{not json",
        }),
      );
      assert.equal(junk.token, null);
      assert.equal(tokenFromUrl(new Request("https://site.test/x?token=bad")), null);
    },
  );

  console.log("Emails");
  const SITE = "https://momen.example";
  await t("links are built from the site URL and the encoded token", () => {
    const tok = newToken();
    assert.equal(confirmUrl(`${SITE}/`, tok), `${SITE}/subscribe/confirm?token=${tok}`);
    assert.equal(unsubscribeUrl(SITE, tok), `${SITE}/subscribe/unsubscribe?token=${tok}`);
    assert.equal(
      oneClickUrl(SITE, tok),
      `${SITE}/api/subscribers/unsubscribe?token=${tok}`,
    );
  });
  await t(
    "the confirmation email has the link, a clear 'ignore this' line and escapes the site name",
    () => {
      const m = buildConfirmationEmail({
        to: "a@x.com",
        from: "Portfolio <p@x.com>",
        siteName: 'Momen <script>alert(1)</script> & "co"',
        confirmLink: `${SITE}/subscribe/confirm?token=abc`,
      });
      assert.deepEqual(m.to, ["a@x.com"]);
      assert.ok(m.text.includes(`${SITE}/subscribe/confirm?token=abc`));
      assert.ok(m.html.includes(`href="${SITE}/subscribe/confirm?token=abc"`));
      assert.ok(!m.html.includes("<script>"), "html escaped");
      assert.match(m.text, /ignore this email/);
      assert.ok(!/[\r\n]/.test(m.subject));
      assert.equal(m.headers, undefined);
    },
  );
  const update = (over: Partial<Parameters<typeof buildUpdateEmail>[0]> = {}) =>
    buildUpdateEmail({
      to: "a@x.com",
      from: "P <p@x.com>",
      siteName: "Momen Tarek",
      kind: "project",
      title: "Quick Show",
      summary: "Movie ticket booking.",
      meta: "Full-stack web app",
      link: `${SITE}/projects/quick-show`,
      unsubscribeLink: unsubscribeUrl(SITE, "t".repeat(43)),
      oneClickLink: oneClickUrl(SITE, "t".repeat(43)),
      ...over,
    });
  await t(
    "update emails carry the item, an unsubscribe link and one-click headers",
    () => {
      const m = update();
      assert.equal(m.subject, "New project: Quick Show");
      assert.ok(m.text.includes("/projects/quick-show"));
      assert.ok(m.text.includes("/subscribe/unsubscribe?token="));
      assert.ok(m.html.includes("/subscribe/unsubscribe?token="));
      assert.equal(
        m.headers?.["List-Unsubscribe"],
        `<${oneClickUrl(SITE, "t".repeat(43))}>`,
      );
      assert.equal(m.headers?.["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
      assert.equal(
        update({ kind: "experience", title: "Full Stack Developer" }).subject,
        "New role: Full Stack Developer",
      );
    },
  );
  await t("one-click header is only added for https links", () => {
    const m = update({
      oneClickLink: "http://localhost:3000/api/subscribers/unsubscribe?token=x",
    });
    assert.ok(m.headers?.["List-Unsubscribe"]);
    assert.equal(m.headers?.["List-Unsubscribe-Post"], undefined);
  });
  await t(
    "CMS text is escaped in html, newlines are stripped from the subject and long text is cut",
    () => {
      const m = update({
        title: "Evil <img src=x onerror=alert(1)>\r\nBcc: x@y.com",
        summary: "<b>bold</b> ".repeat(100),
        meta: '"><script>1</script>',
      });
      assert.ok(!/<img|<b>|<script>/.test(m.html), m.html);
      assert.ok(!/[\r\n]/.test(m.subject));
      assert.ok(m.subject.length <= 150);
      assert.ok(m.text.length < 1500);
    },
  );

  console.log("Notifications");
  const people: Recipient[] = [
    { id: "1", email: "one@x.com" },
    { id: "2", email: "two@x.com" },
    { id: "3", email: "three@x.com" },
  ];
  const build = (r: Recipient): OutgoingEmail => ({
    from: "f",
    to: [r.email],
    subject: "s",
    text: "t",
    html: "h",
  });
  const run = (
    store: NotifyStore,
    send: (m: OutgoingEmail) => Promise<SendResult>,
    entityId = "p1",
  ) =>
    notifySubscribers({
      type: "project",
      entityId,
      label: "Quick Show",
      store,
      build,
      send,
      now: () => T0,
    });
  await t(
    "sends to every confirmed subscriber once and logs each with the provider id",
    async () => {
      const { store, log } = memoryNotifyStore(people);
      const sent: string[] = [];
      const sum = await run(store, async (m) => {
        sent.push(m.to[0]);
        return { status: "sent", id: `msg-${m.to[0]}` };
      });
      assert.deepEqual(sent, ["one@x.com", "two@x.com", "three@x.com"]);
      assert.deepEqual(sum, {
        recipients: 3,
        sent: 3,
        failed: 0,
        skipped: 0,
        alreadyNotified: 0,
      });
      assert.equal(log.get("project:p1:2")?.id, "msg-two@x.com");
    },
  );
  await t(
    "running it again for the same publication sends nothing (no duplicates)",
    async () => {
      const { store } = memoryNotifyStore(people);
      const ok = async (): Promise<SendResult> => ({ status: "sent" });
      await run(store, ok);
      let calls = 0;
      const sum = await run(store, async () => (calls++, { status: "sent" }));
      assert.equal(calls, 0);
      assert.equal(sum.alreadyNotified, 3);
    },
  );
  await t("two overlapping runs cannot both send to the same person", async () => {
    const { store } = memoryNotifyStore(people);
    const sent: string[] = [];
    const slow = async (m: OutgoingEmail): Promise<SendResult> => {
      await new Promise((r) => setTimeout(r, 5));
      sent.push(m.to[0]);
      return { status: "sent" };
    };
    await Promise.all([run(store, slow), run(store, slow)]);
    assert.equal(sent.length, 3);
    assert.equal(new Set(sent).size, 3);
  });
  await t("a different publication is a separate notification", async () => {
    const { store } = memoryNotifyStore(people);
    const ok = async (): Promise<SendResult> => ({ status: "sent" });
    await run(store, ok, "p1");
    assert.equal((await run(store, ok, "p2")).sent, 3);
  });
  await t(
    "one failure (returned or thrown) doesn't stop the rest, and only failed ones are retried later",
    async () => {
      const { store, log } = memoryNotifyStore(people);
      const sum = await run(store, async (m) => {
        if (m.to[0] === "one@x.com")
          return { status: "failed", detail: "Resend responded 500" };
        if (m.to[0] === "two@x.com") throw new Error("boom with secret re_key");
        return { status: "sent" };
      });
      assert.deepEqual([sum.sent, sum.failed], [1, 2]);
      assert.ok(
        !JSON.stringify([...log.values()]).includes("re_key"),
        "thrown error text not logged",
      );
      const retried: string[] = [];
      const again = await run(
        store,
        async (m) => (retried.push(m.to[0]), { status: "sent" }),
      );
      assert.deepEqual(retried, ["one@x.com", "two@x.com"]);
      assert.deepEqual([again.sent, again.alreadyNotified], [2, 1]);
    },
  );
  await t(
    "with no email provider configured everything is logged as skipped and can be sent later",
    async () => {
      const { store } = memoryNotifyStore(people);
      const sum = await run(store, async () => ({
        status: "skipped",
        detail: "RESEND_API_KEY is not set",
      }));
      assert.equal(sum.skipped, 3);
      assert.equal((await run(store, async () => ({ status: "sent" }))).sent, 3);
    },
  );
  await t("nobody confirmed means nothing is sent, and the list is capped", async () => {
    const empty = memoryNotifyStore([]);
    assert.equal(
      (await run(empty.store, async () => ({ status: "sent" }))).recipients,
      0,
    );
    const many = memoryNotifyStore(
      Array.from({ length: MAX_RECIPIENTS + 20 }, (_, i) => ({
        id: String(i),
        email: `u${i}@x.com`,
      })),
    );
    assert.equal(
      (await run(many.store, async () => ({ status: "sent" }))).recipients,
      MAX_RECIPIENTS,
    );
  });

  console.log("Wiring (static checks)");
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  await t(
    "GET on confirm and unsubscribe only redirects; state changes are POST-only",
    () => {
      for (const p of ["confirm", "unsubscribe"]) {
        const src = read(`src/app/api/subscribers/${p}/route.ts`);
        const getPart = src.slice(
          src.indexOf("export function GET"),
          src.indexOf("export async function POST"),
        );
        assert.ok(getPart.includes("redirectTo"), `${p} GET redirects`);
        assert.ok(
          !/Store|confirmSubscription|unsubscribeByToken|recordServerEvent/.test(getPart),
          `${p} GET touches state`,
        );
      }
    },
  );
  await t("token pages are noindex and send no referrer", () => {
    for (const p of ["confirm", "unsubscribe"]) {
      const src = read(`src/app/(site)/subscribe/${p}/page.tsx`);
      assert.match(src, /index: false/);
      assert.match(src, /referrer: "no-referrer"/);
    }
  });
  await t("the notify checkbox is form-only: never stored, off by default", () => {
    const reg = read("src/lib/admin/registry.ts");
    assert.match(reg, /NOTIFY_FIELD/);
    const fields = read("src/lib/admin/fields.ts");
    assert.equal(
      (fields.match(/f\("notifySubscribers"/g) ?? []).length,
      2,
      "project + experience only",
    );
  });
  await t(
    "the confirmation (not the form submit) is what counts as an analytics sign-up",
    () => {
      assert.ok(
        read("src/app/api/subscribers/confirm/route.ts").includes(
          'recordServerEvent("subscriber_signup"',
        ),
      );
      assert.ok(!read("src/app/api/subscribers/route.ts").includes("recordServerEvent"));
    },
  );

  console.log(`\n${passed} subscriber checks passed`);
}
main().catch((e) => {
  console.error("\nFAILED:", e);
  process.exit(1);
});
