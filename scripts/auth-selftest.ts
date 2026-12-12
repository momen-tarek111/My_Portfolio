/** Offline checks for the admin auth building blocks. Run: npm run test:auth */
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";

const PASSWORD = "correct horse battery staple";
const SECRET = "x".repeat(48);
process.env.AUTH_SECRET = SECRET;
process.env.ADMIN_EMAIL = "Admin@Example.com";
const hash = bcrypt.hashSync(PASSWORD, 10);
process.env.ADMIN_PASSWORD_HASH = "b64:" + Buffer.from(hash).toString("base64");
delete process.env.MONGODB_URI;

let passed = 0;
const t = async (name: string, fn: () => unknown) => {
  await fn();
  passed++;
  console.log("  ok  ", name);
};

async function main() {
  const { getAuthConfig } = await import("../src/lib/auth/config");
  const { verifyAdminCredentials } = await import("../src/lib/auth/password");
  const { signSession, verifySessionToken } = await import("../src/lib/auth/session");
  const { safeAdminPath } = await import("../src/lib/auth/safe-redirect");
  const { hit, reset } = await import("../src/lib/auth/rate-limit");

  const cfg = getAuthConfig()!;
  const key = new TextEncoder().encode(SECRET);

  await t("config accepts a valid setup and normalizes the email", () => {
    assert.ok(cfg);
    assert.equal(cfg.email, "admin@example.com");
  });
  await t("config is null when the secret is too short", () => {
    const keep = process.env.AUTH_SECRET;
    process.env.AUTH_SECRET = "short";
    assert.equal(getAuthConfig(), null);
    process.env.AUTH_SECRET = keep;
  });
  await t("config is null when the hash is not bcrypt", () => {
    const keep = process.env.ADMIN_PASSWORD_HASH;
    process.env.ADMIN_PASSWORD_HASH = "plaintext-password";
    assert.equal(getAuthConfig(), null);
    process.env.ADMIN_PASSWORD_HASH = keep;
  });
  await t("correct credentials pass (email is case-insensitive)", async () => {
    assert.equal(await verifyAdminCredentials("admin@example.com", PASSWORD), true);
    assert.equal(await verifyAdminCredentials("  ADMIN@example.com ", PASSWORD), true);
  });
  await t("wrong password and wrong email fail", async () => {
    assert.equal(await verifyAdminCredentials("admin@example.com", "wrong"), false);
    assert.equal(await verifyAdminCredentials("other@example.com", PASSWORD), false);
  });
  await t("a valid session token verifies", async () => {
    const s = await verifySessionToken(await signSession(cfg, cfg.email));
    assert.equal(s?.email, "admin@example.com");
    assert.ok(s!.expiresAt > Date.now());
  });
  await t("missing, garbage and tampered tokens are rejected", async () => {
    const good = await signSession(cfg, cfg.email);
    const [h, p, sig] = good.split(".");
    assert.equal(await verifySessionToken(undefined), null);
    assert.equal(await verifySessionToken("not.a.jwt"), null);
    assert.equal(await verifySessionToken(`${h}.${p}.${sig.slice(0, -2)}AA`), null);
    const forgedPayload = Buffer.from(
      JSON.stringify({
        sub: "admin",
        role: "admin",
        email: "evil@x.com",
        exp: 9999999999,
      }),
    ).toString("base64url");
    assert.equal(await verifySessionToken(`${h}.${forgedPayload}.${sig}`), null);
  });
  await t("a token signed with a different secret is rejected", async () => {
    const bad = await new SignJWT({ email: cfg.email, role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("admin")
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode("y".repeat(48)));
    assert.equal(await verifySessionToken(bad), null);
  });
  await t("an expired token is rejected", async () => {
    const old = await new SignJWT({ email: cfg.email, role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("admin")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(key);
    assert.equal(await verifySessionToken(old), null);
  });
  await t("an unsigned (alg none) token is rejected", async () => {
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const none = `${enc({ alg: "none", typ: "JWT" })}.${enc({ sub: "admin", role: "admin", email: cfg.email, exp: 9999999999 })}.`;
    assert.equal(await verifySessionToken(none), null);
  });
  await t("a token for another subject or role is rejected", async () => {
    const other = await new SignJWT({ email: cfg.email, role: "viewer" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("admin")
      .setExpirationTime("1h")
      .sign(key);
    assert.equal(await verifySessionToken(other), null);
  });
  await t("changing ADMIN_EMAIL invalidates existing sessions", async () => {
    const tok = await signSession(cfg, cfg.email);
    const keep = process.env.ADMIN_EMAIL;
    process.env.ADMIN_EMAIL = "new@example.com";
    assert.equal(await verifySessionToken(tok), null);
    process.env.ADMIN_EMAIL = keep;
  });
  await t("post-login redirects stay inside /admin", () => {
    assert.equal(safeAdminPath("/admin/projects"), "/admin/projects");
    for (const bad of [
      "https://evil.com",
      "//evil.com",
      "/\\evil.com",
      "/admin/../evil",
      "/admin//evil",
      "/other",
      "/admin/login",
      undefined,
      5,
    ])
      assert.equal(safeAdminPath(bad), "/admin", String(bad));
  });
  await t("rate limiter blocks after the limit, then resets", async () => {
    const r = [];
    for (let i = 0; i < 6; i++) r.push((await hit("test", "1.2.3.4", 5, 60_000)).allowed);
    assert.deepEqual(r, [true, true, true, true, true, false]);
    assert.equal(
      (await hit("test", "9.9.9.9", 5, 60_000)).allowed,
      true,
      "other IPs unaffected",
    );
    await reset("test", "1.2.3.4", 60_000);
    assert.equal((await hit("test", "1.2.3.4", 5, 60_000)).allowed, true);
  });
  console.log(`\n${passed} auth checks passed`);
}
main().catch((e) => {
  console.error("\nFAILED:", e);
  process.exit(1);
});
