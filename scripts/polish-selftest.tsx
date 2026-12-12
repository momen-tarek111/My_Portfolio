/** Phase 16 guards: contrast of the theme tokens, error/loading boundaries, heading levels, grid safety. Run: npm run test:polish */
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  ", name);
};
const root = new URL("../", import.meta.url).pathname;
const read = (p: string) => readFileSync(join(root, p), "utf8");

// --- WCAG contrast on the real tokens ---
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
const css = read("src/app/globals.css");
const tokens = (sel: RegExp) => {
  const block = css.match(sel)?.[1] ?? "";
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
};
const themes = {
  dark: tokens(/:root(?:\[data-theme="dark"\])?[^{]*\{([^}]*)\}/),
  light: tokens(/:root\[data-theme="light"\]\s*\{([^}]*)\}/),
};
for (const [name, k] of Object.entries(themes)) {
  t(`contrast (${name}): text, muted, accent, accent-2 and button text meet AA 4.5:1`, () => {
    for (const bg of [k.bg, k["bg-2"], k.code].filter(Boolean)) {
      assert.ok(ratio(k.fg, bg) >= 4.5, `fg on ${bg}`);
      assert.ok(ratio(k.muted, bg) >= 4.5, `muted on ${bg} = ${ratio(k.muted, bg).toFixed(2)}`);
      assert.ok(ratio(k.accent, bg) >= 4.5, `accent on ${bg} = ${ratio(k.accent, bg).toFixed(2)}`);
      assert.ok(ratio(k["accent-2"], bg) >= 4.5, `accent-2 on ${bg} = ${ratio(k["accent-2"], bg).toFixed(2)}`);
    }
    assert.ok(ratio(k["on-accent"], k.accent) >= 4.5, `on-accent = ${ratio(k["on-accent"], k.accent).toFixed(2)}`);
  });
}
t("subscriber email button colour has AA contrast with its white text", () => {
  const hex = read("src/lib/subscribers/email.ts").match(/background:(#[0-9a-f]{6})/i)?.[1] ?? "";
  assert.ok(ratio(hex, "#ffffff") >= 4.5, hex);
});

// --- boundaries ---
t("public and admin error and loading boundaries exist and never print internals", () => {
  for (const f of ["src/app/(site)/error.tsx", "src/app/global-error.tsx", "src/app/(site)/loading.tsx", "src/app/admin/(panel)/loading.tsx", "src/app/admin/(panel)/error.tsx", "src/app/not-found.tsx"])
    assert.ok(existsSync(join(root, f)), f);
  for (const f of ["src/app/(site)/error.tsx", "src/app/global-error.tsx", "src/app/admin/(panel)/error.tsx"]) {
    const s = read(f);
    assert.match(s, /role="alert"/, f);
    assert.ok(!/error\.(stack|message)/.test(s), `${f} must not render error.message/stack`);
  }
  for (const f of ["src/app/(site)/loading.tsx", "src/app/admin/(panel)/loading.tsx"]) assert.match(read(f), /role="status"/);
  assert.match(read("src/app/global-error.tsx"), /<html/);
});

// --- headings ---
t("pages without a section heading render card titles as h2", () => {
  assert.match(read("src/app/(site)/projects/page.tsx"), /headingLevel="h2"/);
  assert.match(read("src/app/(site)/experience/page.tsx"), /headingLevel="h2"/);
  assert.match(read("src/components/sections/project-card.tsx"), /headingLevel: H = "h3"/);
  assert.match(read("src/components/sections/experience-timeline.tsx"), /headingLevel: H = "h3"/);
});

// --- grids ---
const walk = (d: string): string[] =>
  readdirSync(join(root, d)).flatMap((n) => {
    const p = `${d}/${n}`;
    return statSync(join(root, p)).isDirectory() ? walk(p) : p.endsWith(".tsx") ? [p] : [];
  });
t("every responsive grid starts from one shrinkable column (no mobile overflow)", () => {
  const bad: string[] = [];
  for (const f of walk("src")) {
    for (const m of read(f).matchAll(/className=(?:"|\{`)([^"`]*)/g)) {
      const c = m[1];
      if (/(^|\s)grid(\s|$)/.test(c) && /(sm|md|lg|xl):grid-cols/.test(c) && !/(^|\s)grid-cols-/.test(c)) bad.push(`${f}: ${c.slice(0, 60)}`);
    }
  }
  assert.deepEqual(bad, []);
});
t("tap targets: header brand and footer links have room", () => {
  assert.match(read("src/components/layout/site-nav.tsx"), /py-3 font-mono/);
  assert.ok(read("src/components/layout/site-footer.tsx").includes("items-center py-2"));
});

console.log(`\n${passed} polish checks passed`);
