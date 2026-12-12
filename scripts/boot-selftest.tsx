/** Offline checks for the boot sequence (lines, schedule, gate rules, wiring). Run: npm run test:boot */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { BootSequence } from "../src/components/boot/boot-sequence";
import {
  BOOT_GATE_SCRIPT,
  BOOT_KEY,
  BOOT_TIMING,
  bootLines,
  bootSchedule,
  hasSeenBoot,
  identitySlug,
  markBootSeen,
  shouldBoot,
} from "../src/lib/boot";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  ", name);
};
const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

t("slug matches the spec's whoami output", () => {
  assert.equal(identitySlug("Momen Tarek"), "momen-tarek");
  assert.equal(identitySlug("  Zoë  Ünal "), "zoe-unal");
  assert.equal(identitySlug("###"), "visitor");
});
t("lines: spec order, real data, status only when set", () => {
  const l = bootLines({ name: "Momen Tarek", title: "Software Engineer & Full Stack Developer", status: "Open to new opportunities" });
  assert.deepEqual(
    l.map((x) => x.text),
    ["initializing portfolio...", "loading identity...", "loading systems...", "whoami", "momen-tarek", "role", "Software Engineer & Full Stack Developer", "status", "Open to new opportunities"],
  );
  for (const none of [null, undefined, "  "]) {
    const w = bootLines({ name: "A B", title: "T", status: none });
    assert.ok(!w.some((x) => x.text === "status"), "no invented status");
  }
});
t("duration stays within the 1 to 2 second target", () => {
  const withStatus = bootSchedule(bootLines({ name: "A", title: "T", status: "x" }));
  const without = bootSchedule(bootLines({ name: "A", title: "T" }));
  assert.ok(withStatus.total >= 1000 && withStatus.total + BOOT_TIMING.exitMs <= 2300, String(withStatus.total));
  assert.ok(without.total < withStatus.total);
  assert.ok(withStatus.at.every((v, i, a) => i === 0 || v > a[i - 1]));
});
t("rules: home only, once, not reduced motion, storage must work", () => {
  const ok = { pathname: "/", reducedMotion: false, seen: false, storageOk: true };
  assert.equal(shouldBoot(ok), true);
  assert.equal(shouldBoot({ ...ok, pathname: "/projects" }), false);
  assert.equal(shouldBoot({ ...ok, reducedMotion: true }), false);
  assert.equal(shouldBoot({ ...ok, seen: true }), false);
  assert.equal(shouldBoot({ ...ok, storageOk: false }), false);
});
t("storage: remembered in both stores; broken storage counts as seen", () => {
  const s = { local: mem(), session: mem() };
  assert.equal(hasSeenBoot(s), false);
  markBootSeen(s);
  assert.equal(hasSeenBoot(s), true);
  assert.equal(hasSeenBoot({ local: mem(), session: s.session }), true);
  const broken = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
  assert.equal(hasSeenBoot({ local: broken, session: broken }), true);
  assert.doesNotThrow(() => markBootSeen({ local: broken, session: broken }));
});

function runGate(o: { path: string; reduced?: boolean; local?: ReturnType<typeof mem>; session?: ReturnType<typeof mem>; throwing?: boolean }) {
  const attrs: Record<string, string> = {};
  const local = o.local ?? mem();
  const ctx = {
    location: { pathname: o.path },
    matchMedia: () => ({ matches: Boolean(o.reduced) }),
    localStorage: o.throwing ? { getItem: () => { throw new Error("blocked"); } } : local,
    sessionStorage: o.session ?? mem(),
    document: { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } },
  };
  vm.runInNewContext(BOOT_GATE_SCRIPT, ctx);
  return attrs["data-boot"];
}
t("gate script arms only when every rule allows", () => {
  assert.equal(runGate({ path: "/" }), "pending");
  assert.equal(runGate({ path: "/projects" }), undefined);
  assert.equal(runGate({ path: "/", reduced: true }), undefined);
  const seen = mem();
  seen.setItem(BOOT_KEY, "1");
  assert.equal(runGate({ path: "/", local: seen }), undefined);
  const seenSession = mem();
  seenSession.setItem(BOOT_KEY, "1");
  assert.equal(runGate({ path: "/", session: seenSession }), undefined);
  assert.equal(runGate({ path: "/", throwing: true }), undefined, "unusable storage never arms it");
});
t("server output: hidden by default, real lines present, no status invented", () => {
  const html = renderToStaticMarkup(<BootSequence name="Momen Tarek" title="Engineer" status="Open to work" />);
  assert.match(html, /<script>/);
  assert.match(html, /boot-overlay/);
  assert.ok(html.includes("momen-tarek") && html.includes("Open to work"));
  assert.ok(!/data-shown="true"/.test(html), "nothing is shown from the server");
  assert.ok(!renderToStaticMarkup(<BootSequence name="A" title="B" />).includes(">status<"));
});

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
t("wiring: layout, CSS safety nets, skip paths, route sweep", () => {
  assert.match(read("src/app/(site)/layout.tsx"), /<BootSequence[\s\S]*status=\{availability\?\.label\}/);
  const css = read("src/app/globals.css");
  assert.match(css, /\.boot-overlay \{\s*display: none;/);
  assert.match(css, /html\[data-boot="pending"\] \.boot-overlay \{/);
  assert.match(css, /animation: boot-failsafe 0\.3s ease 4s forwards/);
  const mq = css.indexOf("Phase 15");
  assert.ok(css.indexOf("prefers-reduced-motion: no-preference", mq) > 0, "animation is behind no-preference");
  const run = read("src/components/boot/boot-runner.tsx");
  for (const k of ["Escape", "Enter", "onClick", "Skip intro", "markBootSeen"]) assert.ok(run.includes(k), k);
  assert.ok(run.indexOf("markBootSeen") < run.indexOf("setPhase(\"leaving\"), total"), "remembered before it plays");
  assert.match(read("src/components/motion/page-transition.tsx"), /route-sweep/);
  assert.match(read("src/lib/boot.ts"), /failsafeMs: 4000/);
});

console.log(`\n${passed} boot checks passed`);
