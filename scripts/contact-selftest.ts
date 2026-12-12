/** Offline checks for the contact system (validation, spam rules, email, request handling). Run: npm run test:contact */
import assert from "node:assert/strict";
import {
  buildContactEmail,
  escapeHtml,
  getEmailConfig,
  sendEmail,
} from "../src/lib/contact/email";
import {
  LIMITS,
  MAX_BODY_BYTES,
  parseBody,
  processContact,
  type ContactDeps,
  type ContactRequest,
  type StoredMessage,
} from "../src/lib/contact/process";
import { assessSubmission, fingerprint, hashIp } from "../src/lib/contact/spam";
import { cleanText, contactInput } from "../src/lib/validation/contact";

let passed = 0;
const t = async (name: string, fn: () => unknown) => {
  await fn();
  passed++;
  console.log("  ok  ", name);
};
const good = {
  name: "Sara Ahmed",
  email: "sara@example.com",
  subject: "Project inquiry",
  message: "Hi Momen, I would like to talk about a project.",
};

async function main() {
  console.log("Validation and sanitizing");
  await t("accepts a normal message and normalizes the email", () => {
    const r = contactInput.parse({ ...good, email: "  Sara@Example.COM " });
    assert.equal(r.email, "sara@example.com");
    assert.equal(r.name, "Sara Ahmed");
  });
  await t("accepts Arabic and other Unicode names and messages", () => {
    const r = contactInput.parse({
      name: "مؤمن طارق",
      email: "a@b.co",
      subject: "مرحبا",
      message: "أود مناقشة مشروع معك، شكراً لك.",
    });
    assert.equal(r.name, "مؤمن طارق");
  });
  await t(
    "collapses newlines in one-line fields, preventing email header injection",
    () => {
      const r = contactInput.parse({
        ...good,
        subject: "Hello\r\nBcc: attacker@evil.com",
        name: "A\nB",
      });
      assert.ok(!/[\r\n]/.test(r.subject) && !/[\r\n]/.test(r.name));
      assert.equal(r.subject, "Hello Bcc: attacker@evil.com");
    },
  );
  await t("strips control, zero-width and bidi-override characters", () => {
    assert.equal(cleanText("a\u0000b\u200Bc\u202Ed\u0007e"), "abcde");
    assert.equal(
      contactInput.parse({ ...good, name: "Sara\u202E Ahmed" }).name,
      "Sara Ahmed",
    );
  });
  await t(
    "keeps single and double newlines in messages but caps blank runs; normalizes CRLF",
    () => {
      const r = contactInput.parse({
        ...good,
        message: "line one is here\r\n\r\n\r\n\r\nline two is here\r\nline three",
      });
      assert.equal(r.message, "line one is here\n\nline two is here\nline three");
    },
  );
  await t("rejects bad emails", () => {
    for (const bad of [
      "",
      "nope",
      "a@b",
      "a b@c.com",
      "@x.com",
      "a@@x.com",
      "a@x..com",
      `${"a".repeat(250)}@x.com`,
      "<script>@x.com",
    ])
      assert.equal(contactInput.safeParse({ ...good, email: bad }).success, false, bad);
  });
  await t("enforces length boundaries", () => {
    assert.equal(
      contactInput.safeParse({ ...good, message: "123456789" }).success,
      false,
    );
    assert.equal(
      contactInput.safeParse({ ...good, message: "1234567890" }).success,
      true,
    );
    assert.equal(
      contactInput.safeParse({ ...good, message: "x".repeat(5000) }).success,
      true,
    );
    assert.equal(
      contactInput.safeParse({ ...good, message: "x".repeat(5001) }).success,
      false,
    );
    assert.equal(
      contactInput.safeParse({ ...good, name: "n".repeat(101) }).success,
      false,
    );
    assert.equal(
      contactInput.safeParse({ ...good, subject: "s".repeat(151) }).success,
      false,
    );
    assert.equal(contactInput.safeParse({ ...good, name: "   " }).success, false);
  });
  await t("rejects non-string and missing fields with friendly messages", () => {
    const r = contactInput.safeParse({
      name: 5,
      email: null,
      subject: undefined,
      message: { a: 1 },
    });
    assert.equal(r.success, false);
    assert.equal(new Set(r.error!.issues.map((i) => i.path[0])).size, 4);
    for (const i of r.error!.issues)
      assert.ok(!/expected|received|Invalid input/i.test(i.message), i.message);
  });
  await t("stores HTML as plain text (it is escaped when displayed or emailed)", () => {
    assert.equal(
      contactInput.parse({ ...good, message: "<script>alert(1)</script> hello" }).message,
      "<script>alert(1)</script> hello",
    );
  });

  console.log("Spam rules");
  const base = {
    name: "A",
    subject: "S",
    message: "A normal friendly message about a project.",
  };
  await t("a filled honeypot is dropped; whitespace-only is not", () => {
    assert.equal(assessSubmission({ ...base, honeypot: "http://spam" }).drop, true);
    assert.equal(assessSubmission({ ...base, honeypot: "   " }).drop, false);
    assert.equal(assessSubmission({ ...base, honeypot: undefined }).drop, false);
  });
  await t("too-fast only below 1.5s and only for real numbers", () => {
    assert.deepEqual(assessSubmission({ ...base, elapsedMs: 400 }).flags, ["too-fast"]);
    for (const ok of [1500, 8000, undefined, "fast", Number.NaN, -5, Infinity])
      assert.deepEqual(
        assessSubmission({ ...base, elapsedMs: ok }).flags,
        [],
        String(ok),
      );
  });
  await t("more than two links in the message is flagged, two is fine", () => {
    assert.deepEqual(
      assessSubmission({ ...base, message: "see http://a.com and https://b.com" }).flags,
      [],
    );
    assert.deepEqual(
      assessSubmission({ ...base, message: "http://a.com https://b.com www.c.com" })
        .flags,
      ["many-links"],
    );
  });
  await t(
    "links in name or subject are flagged consistently across repeated calls (no regex state)",
    () => {
      for (let i = 0; i < 4; i++) {
        assert.ok(
          assessSubmission({ ...base, name: "visit www.spam.com" }).flags.includes(
            "link-in-name-or-subject",
          ),
        );
        assert.ok(
          assessSubmission({ ...base, subject: "https://spam.com" }).flags.includes(
            "link-in-name-or-subject",
          ),
        );
      }
    },
  );
  await t("repeated-character floods are flagged; normal text and Arabic are not", () => {
    assert.ok(
      assessSubmission({ ...base, message: "a".repeat(30) }).flags.includes(
        "repeated-characters",
      ),
    );
    assert.deepEqual(
      assessSubmission({ ...base, message: "أود مناقشة مشروع معك، شكراً جزيلاً لك!!!" })
        .flags,
      [],
    );
    assert.deepEqual(
      assessSubmission({ ...base, message: "Thanks so much!!!!!!!! Looking forward." })
        .flags,
      [],
    );
  });
  await t(
    "fingerprint ignores email case; differs by message; ip hash is stable, salted and short",
    () => {
      assert.equal(
        fingerprint("A@x.com", "hi there"),
        fingerprint("a@x.com", "hi there"),
      );
      assert.notEqual(
        fingerprint("a@x.com", "hi there"),
        fingerprint("a@x.com", "hi there!"),
      );
      assert.equal(hashIp("1.2.3.4", "s"), hashIp("1.2.3.4", "s"));
      assert.notEqual(hashIp("1.2.3.4", "s"), hashIp("1.2.3.4", "t"));
      assert.equal(hashIp("1.2.3.4", "s").length, 32);
      assert.ok(!hashIp("1.2.3.4", "s").includes("1.2.3.4"));
    },
  );

  console.log("Email");
  const evil = contactInput.parse({
    name: "<img src=x onerror=alert(1)>",
    email: "e@x.com",
    subject: "<b>Hi</b>",
    message: "</blockquote><script>alert(1)</script> & \"quotes\" 'single'",
  });
  const mail = buildContactEmail(evil, {
    id: "abc123",
    to: "owner@example.com",
    from: "Portfolio <n@x.com>",
    adminUrl: "https://site.example/",
  });
  await t("HTML body escapes everything a visitor typed", () => {
    for (const raw of ["<script", "<img", "<b>Hi", "onerror=alert(1)>"])
      assert.ok(!mail.html.includes(raw), `raw ${raw} leaked into the HTML`);
    for (const escaped of [
      "&lt;script&gt;",
      "&lt;img src=x",
      "&amp;",
      "&quot;quotes&quot;",
      "&#39;single&#39;",
    ])
      assert.ok(mail.html.includes(escaped), `${escaped} missing`);
  });
  await t(
    "plain-text body keeps the original text; reply-to is the visitor; link points at the admin inbox",
    () => {
      assert.ok(mail.text.includes("<script>alert(1)</script>"));
      assert.equal(mail.reply_to, "e@x.com");
      assert.deepEqual(mail.to, ["owner@example.com"]);
      assert.ok(
        mail.text.includes("https://site.example/admin/messages/abc123") &&
          !mail.text.includes("//admin"),
      );
    },
  );
  await t("subject line is one line and bounded", () => {
    const m = buildContactEmail(
      { ...good, subject: "x".repeat(150) },
      { id: "1", to: "o@x.com", from: "f@x.com", adminUrl: "https://s" },
    );
    assert.ok(m.subject.length <= 150 && !/[\r\n]/.test(m.subject));
  });
  await t("escapeHtml covers the five dangerous characters", () =>
    assert.equal(escapeHtml(`<>&"'`), "&lt;&gt;&amp;&quot;&#39;"),
  );
  await t(
    "getEmailConfig needs RESEND_API_KEY; the default sender is Resend's test address",
    () => {
      const keep = { ...process.env };
      delete process.env.RESEND_API_KEY;
      delete process.env.CONTACT_FROM_EMAIL;
      assert.equal(getEmailConfig(), null);
      process.env.RESEND_API_KEY = "re_test";
      assert.match(getEmailConfig()!.from, /onboarding@resend\.dev/);
      process.env.CONTACT_FROM_EMAIL = "Me <me@mydomain.com>";
      assert.equal(getEmailConfig()!.from, "Me <me@mydomain.com>");
      Object.assign(process.env, keep);
    },
  );
  await t(
    "sendEmail: sends a bearer-authenticated JSON request and never puts the key in the body",
    async () => {
      let seen: { url: string; init: RequestInit } | null = null;
      const fake = (async (url: string, init: RequestInit) => {
        seen = { url, init };
        return new Response("{}", { status: 200 });
      }) as unknown as typeof fetch;
      const r = await sendEmail({ apiKey: "re_secret_key", from: "f@x.com" }, mail, fake);
      assert.deepEqual(r, { status: "sent" });
      assert.equal(seen!.url, "https://api.resend.com/emails");
      assert.equal(
        (seen!.init.headers as Record<string, string>).Authorization,
        "Bearer re_secret_key",
      );
      assert.ok(!String(seen!.init.body).includes("re_secret_key"));
      assert.equal(JSON.parse(String(seen!.init.body)).reply_to, "e@x.com");
    },
  );
  await t(
    "sendEmail reports failure for non-2xx and network errors, skips when unconfigured, and never throws",
    async () => {
      const bad = (async () =>
        new Response("no", { status: 403 })) as unknown as typeof fetch;
      const boom = (async () => {
        throw new Error("ECONNREFUSED re_secret_key");
      }) as unknown as typeof fetch;
      const a = await sendEmail({ apiKey: "re_secret_key", from: "f" }, mail, bad);
      const b = await sendEmail({ apiKey: "re_secret_key", from: "f" }, mail, boom);
      assert.equal(a.status, "failed");
      assert.match(a.detail!, /403/);
      assert.equal(b.status, "failed");
      assert.ok(!b.detail!.includes("re_secret_key"), "secret not echoed");
      assert.equal((await sendEmail(null, mail)).status, "skipped");
    },
  );

  console.log("Request handling");
  const state = {
    saved: [] as StoredMessage[],
    notified: [] as string[],
    limits: new Map<string, number>(),
    dup: false,
    saveFails: false,
    limiterBroken: false,
  };
  const reset = () =>
    Object.assign(state, {
      saved: [],
      notified: [],
      limits: new Map(),
      dup: false,
      saveFails: false,
      limiterBroken: false,
    });
  const deps = (over: Partial<ContactDeps> = {}): ContactDeps => ({
    dbReady: true,
    rateLimit: async (scope, id, limit) => {
      if (state.limiterBroken) throw new Error("db down");
      const k = `${scope}:${id}`,
        n = (state.limits.get(k) ?? 0) + 1;
      state.limits.set(k, n);
      return { allowed: n <= limit, retryAfterSec: 1800 };
    },
    isDuplicate: async () => state.dup,
    save: async (doc) => {
      if (state.saveFails) throw new Error("write failed");
      state.saved.push(doc);
      return { id: "507f1f77bcf86cd799439011" };
    },
    notify: (id) => {
      state.notified.push(id);
    },
    ...over,
  });
  const req = (body: unknown, over: Partial<ContactRequest> = {}): ContactRequest => ({
    origin: "https://site.example",
    host: "site.example",
    contentType: "application/json",
    rawBody: typeof body === "string" ? body : JSON.stringify(body),
    ip: "9.9.9.9",
    ...over,
  });

  await t(
    "a valid message is stored as new, notified once, and the visitor gets ok",
    async () => {
      reset();
      const r = await processContact(req(good), deps());
      assert.deepEqual([r.status, r.body], [200, { ok: true }]);
      assert.equal(state.saved.length, 1);
      assert.equal(state.saved[0].status, "new");
      assert.equal(state.saved[0].emailStatus, "pending");
      assert.deepEqual(state.saved[0].flags, []);
      assert.deepEqual(state.notified, ["507f1f77bcf86cd799439011"]);
    },
  );
  await t("a cross-site Origin is refused (403) and nothing is stored", async () => {
    reset();
    const r = await processContact(req(good, { origin: "https://evil.example" }), deps());
    assert.equal(r.status, 403);
    assert.equal(state.saved.length, 0);
    assert.equal(
      (await processContact(req(good, { origin: "not a url" }), deps())).status,
      403,
    );
  });
  await t(
    "a request with no Origin (curl, no-JS fallbacks) is still processed and limited",
    async () => {
      reset();
      assert.equal(
        (await processContact(req(good, { origin: null }), deps())).status,
        200,
      );
    },
  );
  await t("oversized and malformed bodies are rejected (413 / 400)", async () => {
    reset();
    assert.equal(
      (
        await processContact(
          req({ ...good, message: "x".repeat(MAX_BODY_BYTES) }),
          deps(),
        )
      ).status,
      413,
    );
    for (const raw of ["{not json", "[1,2]", "null", '"str"', ""])
      assert.equal((await processContact(req(raw), deps())).status, 400, raw);
    assert.equal(state.saved.length, 0);
  });
  await t("form-encoded posts (no-JS fallback) are understood", async () => {
    reset();
    const body = new URLSearchParams(good).toString();
    assert.equal(
      (
        await processContact(
          req(body, { contentType: "application/x-www-form-urlencoded" }),
          deps(),
        )
      ).status,
      200,
    );
    assert.equal(state.saved.length, 1);
    assert.deepEqual(parseBody("application/x-www-form-urlencoded", "a=1&b=2"), {
      a: "1",
      b: "2",
    });
  });
  await t(
    "honeypot: bots get a normal-looking success, nothing is stored, emailed or counted against anyone",
    async () => {
      reset();
      const r = await processContact(
        req({ ...good, website: "http://spam.example" }),
        deps(),
      );
      assert.deepEqual([r.status, r.body], [200, { ok: true }]);
      assert.equal(state.saved.length, 0);
      assert.equal(state.notified.length, 0);
      assert.equal(state.limits.size, 0);
    },
  );
  await t(
    "validation errors come back per field (422) and nothing is stored",
    async () => {
      reset();
      const r = await processContact(
        req({ ...good, email: "nope", message: "short" }),
        deps(),
      );
      assert.equal(r.status, 422);
      const e = r.body.errors as Record<string, string>;
      assert.deepEqual(Object.keys(e).sort(), ["email", "message"]);
      assert.equal(state.saved.length, 0);
    },
  );
  await t(
    `rate limit: ${LIMITS.ip.limit} per IP per hour, then 429 with Retry-After`,
    async () => {
      reset();
      const out = [];
      for (let i = 0; i < 7; i++)
        out.push(
          (
            await processContact(
              req({
                ...good,
                email: `u${i}@x.com`,
                message: `message number ${i} is here`,
              }),
              deps(),
            )
          ).status,
        );
      assert.deepEqual(out, [200, 200, 200, 200, 200, 429, 429]);
      const r = await processContact(req(good), deps());
      assert.equal(r.status, 429);
      assert.equal(r.headers!["Retry-After"], "1800");
      assert.equal(typeof r.body.retryAfterSec, "number");
      assert.equal(
        (
          await processContact(
            req({ ...good, email: "z@x.com" }, { ip: "8.8.8.8" }),
            deps(),
          )
        ).status,
        200,
        "another IP is unaffected",
      );
    },
  );
  await t(
    `rate limit: ${LIMITS.email.limit} per email address per hour even from different IPs`,
    async () => {
      reset();
      const out = [];
      for (let i = 0; i < 5; i++)
        out.push(
          (
            await processContact(
              req(
                { ...good, message: `different message ${i} here` },
                { ip: `1.1.1.${i}` },
              ),
              deps(),
            )
          ).status,
        );
      assert.deepEqual(out, [200, 200, 200, 429, 429]);
    },
  );
  await t(
    "invalid submissions also count against the IP limit (junk can't be hammered for free)",
    async () => {
      reset();
      for (let i = 0; i < 5; i++) await processContact(req({ name: "" }), deps());
      assert.equal((await processContact(req(good), deps())).status, 429);
    },
  );
  await t(
    "if the rate limiter itself fails, the form fails closed (503) rather than open",
    async () => {
      reset();
      state.limiterBroken = true;
      const r = await processContact(req(good), deps());
      assert.equal(r.status, 503);
      assert.equal(state.saved.length, 0);
      assert.match(String(r.body.error), /email me directly/i);
    },
  );
  await t("no database -> 503 with a helpful message, after validation", async () => {
    reset();
    const r = await processContact(req(good), deps({ dbReady: false }));
    assert.equal(r.status, 503);
    assert.equal(state.saved.length, 0);
    assert.equal(
      (await processContact(req({ ...good, email: "bad" }), deps({ dbReady: false })))
        .status,
      422,
    );
  });
  await t(
    "a duplicate submission is accepted quietly and not stored or emailed again",
    async () => {
      reset();
      state.dup = true;
      const r = await processContact(req(good), deps());
      assert.equal(r.status, 200);
      assert.equal(state.saved.length, 0);
      assert.equal(state.notified.length, 0);
    },
  );
  await t(
    "suspicious messages are stored archived with flags, with no notification (never lost)",
    async () => {
      reset();
      const r = await processContact(
        req({
          ...good,
          elapsedMs: 300,
          message: "buy http://a.com http://b.com http://c.com now please",
        }),
        deps(),
      );
      assert.equal(r.status, 200);
      assert.equal(state.saved.length, 1);
      assert.equal(state.saved[0].status, "archived");
      assert.equal(state.saved[0].emailStatus, "skipped");
      assert.deepEqual(state.saved[0].flags.sort(), ["many-links", "too-fast"]);
      assert.equal(state.notified.length, 0);
    },
  );
  await t("a save failure returns 500 and does not send a notification", async () => {
    reset();
    state.saveFails = true;
    const r = await processContact(req(good), deps());
    assert.equal(r.status, 500);
    assert.equal(state.notified.length, 0);
    assert.match(String(r.body.error), /wasn't saved/);
  });
  await t("a notification that throws cannot lose or fail the message", async () => {
    reset();
    const r = await processContact(
      req(good),
      deps({
        notify: () => {
          throw new Error("boom");
        },
      }),
    );
    assert.equal(r.status, 200);
    assert.equal(state.saved.length, 1);
  });
  await t("error responses never include stack traces or internals", async () => {
    reset();
    state.saveFails = true;
    for (const r of [
      await processContact(req(good), deps()),
      await processContact(req("{bad"), deps()),
      await processContact(req(good, { origin: "https://x.y" }), deps()),
    ])
      assert.ok(
        !/at \w|Error:|mongo|stack|write failed/i.test(JSON.stringify(r.body)),
        JSON.stringify(r.body),
      );
  });
  console.log(`\n${passed} contact checks passed`);
}
main().catch((e) => {
  console.error("\nFAILED:", e);
  process.exit(1);
});
