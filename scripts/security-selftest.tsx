/** Phase 17 guards: client IP, link schemes, CSP and headers, secrets, wiring. Run: npm run test:security */
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { clientIpFrom } from "../src/lib/http/client-ip";
import { adminCsp, baseSecurityHeaders, makeNonce, publicCsp } from "../src/lib/security/headers";
import { certificateInput, projectInput, siteSettingsInput } from "../src/lib/validation/content";
import { fileURLToPath } from "node:url";
let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  ", name);
};
const root = fileURLToPath(new URL("../", import.meta.url));
const read = (p: string) => readFileSync(join(root, p), "utf8");
const hdr = (o: Record<string, string>) => ({ get: (k: string) => o[k.toLowerCase()] ?? null });

t("client IP: platform headers win; the leftmost x-forwarded-for entry is never trusted", () => {
  assert.equal(clientIpFrom(hdr({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" })), "203.0.113.9");
  assert.equal(clientIpFrom(hdr({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "198.51.100.4" })), "198.51.100.4");
  assert.equal(clientIpFrom(hdr({ "x-vercel-forwarded-for": "198.51.100.7", "x-real-ip": "1.1.1.1" })), "198.51.100.7");
  assert.equal(clientIpFrom(hdr({ "x-forwarded-for": "2001:db8::1" })), "2001:db8::1");
});
t("client IP: junk and missing values share the 'unknown' bucket", () => {
  assert.equal(clientIpFrom(hdr({})), "unknown");
  assert.equal(clientIpFrom(hdr({ "x-forwarded-for": "<script>, evil value" })), "unknown");
  assert.equal(clientIpFrom(hdr({ "x-real-ip": "x".repeat(100) })), "unknown");
});

const base = { title: "T", slug: "t", shortDescription: "s", category: "Web" } as Record<string, unknown>;
const settingsBase = { name: "A", fullName: "A B", primaryTitle: "Dev", positioning: "p", email: "a@b.co", location: "Cairo", shortBio: "b" } as Record<string, unknown>;
t("links: http(s) accepted; javascript:, data:, file: and ftp: rejected on every url field", () => {
  const ok = (v: string) => projectInput.safeParse({ ...base, liveUrl: v }).success;
  assert.equal(ok("https://example.com/x"), true);
  assert.equal(ok("http://example.com"), true);
  for (const bad of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<b>x</b>", "file:///etc/passwd", "ftp://x.com", "//evil.com"])
    assert.equal(ok(bad), false, bad);
  assert.equal(certificateInput.safeParse({ title: "C", issuer: "I", verifyUrl: "javascript:alert(1)" }).success, false);
  assert.equal(certificateInput.safeParse({ title: "C", issuer: "I", verifyUrl: "https://x.co/v" }).success, true);
  assert.equal(siteSettingsInput.safeParse({ ...settingsBase, githubUrl: "javascript:alert(1)" }).success, false);
  assert.equal(siteSettingsInput.safeParse({ ...settingsBase, githubUrl: "https://github.com/x" }).success, true, "fixture is otherwise valid");
});

t("public CSP: self-only with no plugins, framing or base hijack; no eval", () => {
  const c = publicCsp();
  for (const d of ["default-src 'self'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'", "object-src 'self'", "img-src 'self' data: blob: https://res.cloudinary.com"])
    assert.ok(c.includes(d), d);
  assert.ok(!c.includes("unsafe-eval"));
  assert.ok(!/(^|; )script-src[^;]*https?:/.test(c), "no third-party script origins");
});
t("admin CSP: nonce + strict-dynamic, no inline script, no framing, no plugins", () => {
  const n = makeNonce();
  const c = adminCsp(n);
  const script = c.split("; ").find((d) => d.startsWith("script-src"))!;
  assert.ok(script.includes(`'nonce-${n}'`) && script.includes("'strict-dynamic'"));
  assert.ok(!script.includes("unsafe-inline") && !script.includes("unsafe-eval"));
  assert.ok(c.includes("frame-ancestors 'none'") && c.includes("object-src 'none'"));
  assert.notEqual(makeNonce(), makeNonce());
  assert.match(n, /^[A-Za-z0-9+/]{22}==$/);
});
t("base headers: nosniff, referrer, permissions, COOP, HSTS (no preload)", () => {
  const m = Object.fromEntries(baseSecurityHeaders.map((h) => [h.key, h.value]));
  assert.equal(m["X-Content-Type-Options"], "nosniff");
  assert.match(m["Strict-Transport-Security"], /max-age=\d{8,}; includeSubDomains$/);
  assert.ok(!/preload/.test(m["Strict-Transport-Security"]));
  assert.match(m["Permissions-Policy"], /camera=\(\).*microphone=\(\).*geolocation=\(\)/);
  assert.equal(m["Cross-Origin-Opener-Policy"], "same-origin");
});

t("wiring: config headers, admin excluded from the static CSP, proxy nonce, theme nonce, poweredBy off", () => {
  const cfg = read("next.config.ts");
  assert.match(cfg, /poweredByHeader: false/);
  assert.match(cfg, /\(\?!admin/);
  assert.match(cfg, /publicCsp\(\)/);
  const proxy = read("src/proxy.ts");
  assert.match(proxy, /adminCsp\(nonce\)/);
  assert.match(proxy, /"x-nonce"/);
  assert.match(proxy, /X-Frame-Options", "DENY"/);
  assert.match(read("src/app/admin/layout.tsx"), /ThemeProvider nonce=\{nonce\}/);
  assert.ok(!read("src/app/layout.tsx").includes("ThemeProvider"), "root layout must stay static (no nonce, no headers())");
  assert.ok(!/headers\(\)/.test(read("src/app/layout.tsx")));
});
t("internal reference pages are not served in production", () => {
  for (const f of ["src/app/showcase/page.tsx", "src/app/design-system/page.tsx"]) assert.match(read(f), /SHOW_DEV_PAGES/);
});
t("every client-IP read goes through the shared helper", () => {
  const offenders: string[] = [];
  const walk = (d: string): string[] =>
    readdirSync(join(root, d)).flatMap((n) => {
      const p = `${d}/${n}`;
      return statSync(join(root, p)).isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p] : [];
    });
  for (const f of walk("src")) if (f !== "src/lib/http/client-ip.ts" && read(f).includes("x-forwarded-for")) offenders.push(f);
  assert.deepEqual(offenders, []);
});

t("secrets: env files ignored, nothing secret is public or in client code, no keys in source", () => {
  assert.match(read(".gitignore"), /^\.env\*$/m);
  assert.match(read(".gitignore"), /^!\.env\.example$/m);
  const pub = [...read(".env.example").matchAll(/^#?\s*(NEXT_PUBLIC_\w+)/gm)].map((m) => m[1]);
  assert.deepEqual(pub, ["NEXT_PUBLIC_SITE_URL"]);
  const walk = (d: string): string[] =>
    readdirSync(join(root, d)).flatMap((n) => {
      const p = `${d}/${n}`;
      return statSync(join(root, p)).isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p] : [];
    });
  for (const f of walk("src")) {
    const s = read(f);
    if (/^["']use client["']/m.test(s.slice(0, 200)))
      for (const m of s.matchAll(/process\.env\.(\w+)/g)) assert.ok(m[1].startsWith("NEXT_PUBLIC_") || m[1] === "NODE_ENV", `${f} reads ${m[1]} in client code`);
    // password.ts holds a throwaway bcrypt hash used only to equalise timing for unknown emails; it is not anyone's password.
    if (f === "src/lib/auth/password.ts") continue;
    assert.ok(!/(mongodb(\+srv)?:\/\/[^\s"'`$]+:[^\s"'`$@]+@|re_[A-Za-z0-9]{20,}|sk_(live|test)_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53})/.test(s), `${f} contains what looks like a credential`);
  }
  assert.ok(existsSync(join(root, ".env.example")));
});

console.log(`\n${passed} security checks passed`);
