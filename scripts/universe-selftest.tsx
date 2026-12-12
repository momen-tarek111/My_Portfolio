/** Offline checks for the Developer Universe (pure logic, static fallback, wiring). Run: npm run test:universe */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticUniverse } from "../src/components/three/static-universe";
import {
  QUALITY,
  chooseQuality,
  scrollProgress,
  type QualityEnv,
} from "../src/lib/universe";
import {
  SPIN_SPEED,
  depthOf,
  fibonacciSphere,
  pickGlobeSkills,
  rotatePoint,
} from "../src/lib/skill-globe";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  ", name);
};
const base: QualityEnv = {
  reducedMotion: false,
  webgl: true,
  coarsePointer: false,
  width: 1440,
  cores: 8,
  memoryGb: 8,
};

t("quality: capable desktop is full", () => assert.equal(chooseQuality(base), "full"));
t("quality: reduced motion, save-data and no WebGL are static", () => {
  assert.equal(chooseQuality({ ...base, reducedMotion: true }), "static");
  assert.equal(chooseQuality({ ...base, saveData: true }), "static");
  assert.equal(chooseQuality({ ...base, webgl: false }), "static");
});
t("quality: weak devices static; phones and modest machines lite", () => {
  assert.equal(chooseQuality({ ...base, cores: 2 }), "static");
  assert.equal(chooseQuality({ ...base, memoryGb: 2 }), "static");
  assert.equal(chooseQuality({ ...base, coarsePointer: true }), "lite");
  assert.equal(chooseQuality({ ...base, width: 390 }), "lite");
  assert.equal(chooseQuality({ ...base, cores: 4 }), "lite");
});
t("quality: unknown hardware hints are not held against the visitor", () =>
  assert.equal(chooseQuality({ ...base, cores: undefined, memoryGb: undefined }), "full"),
);
t("lite is lighter than full", () => {
  assert.ok(QUALITY.lite.dust < QUALITY.full.dust);
  assert.ok(QUALITY.lite.maxSkills < QUALITY.full.maxSkills);
  assert.equal(QUALITY.lite.hover, true, "phones get tap-to-highlight");
});

const groups = [
  { category: "Languages", skills: ["Go", "TypeScript", "C#", "Rust"] },
  { category: "Empty", skills: [] },
  { category: "Databases", skills: ["MongoDB", "mongodb", "SQL Server"] },
  { category: "Tools", skills: ["Git", " ", "Docker"] },
];
t("globe skills: real only, categories mixed evenly, preferred first, deduplicated, capped", () => {
  const all = pickGlobeSkills(groups, 50);
  assert.equal(all.length, 8, "4 languages + 2 databases (MongoDB once) + 2 tools");
  assert.deepEqual(new Set(all.map((s) => s.name.toLowerCase())).size, all.length);
  assert.ok(!all.some((s) => s.name.trim() === "" || s.category === "Empty"));
  const firstThree = pickGlobeSkills(groups, 3);
  assert.deepEqual(firstThree.map((s) => s.group).sort(), [0, 1, 2], "one from each non-empty category first");
  assert.equal(pickGlobeSkills(groups, 5).length, 5);
  assert.equal(all.find((s) => s.name === "TypeScript") && all[0].name, "TypeScript", "preferred first");
  assert.deepEqual(pickGlobeSkills([], 5), []);
  assert.deepEqual(pickGlobeSkills(groups, 0), []);
});
t("fibonacci sphere: unit vectors, evenly spread, distinct", () => {
  for (const n of [1, 5, 26]) {
    const pts = fibonacciSphere(n);
    assert.equal(pts.length, n);
    for (const p of pts) assert.ok(Math.abs(Math.hypot(p.x, p.y, p.z) - 1) < 1e-9);
    assert.equal(new Set(pts.map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)}`)).size, n);
  }
  const ys = fibonacciSphere(26).map((p) => p.y);
  assert.ok(Math.min(...ys) < -0.9 && Math.max(...ys) > 0.9, "covers the whole sphere");
});
t("rotation keeps length; a full turn returns to the start", () => {
  const p = { x: 0.3, y: 0.5, z: Math.sqrt(1 - 0.09 - 0.25) };
  const a = rotatePoint(p, 0.4);
  assert.ok(Math.abs(Math.hypot(a.x, a.y, a.z) - 1) < 1e-9);
  const b = rotatePoint(p, 0.4 + Math.PI * 2);
  assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9);
  assert.ok(depthOf(1) === 1 && depthOf(-1) === 0 && depthOf(0) === 0.5);
});
t("spin: a full 360 degree turn takes about 22 seconds, always", () => {
  assert.ok(Math.abs(SPIN_SPEED * 22 - Math.PI * 2) < 1e-9);
});
t("scroll progress is clamped and safe", () => {
  assert.equal(scrollProgress(-50, 800), 0);
  assert.equal(scrollProgress(400, 800), 0.5);
  assert.equal(scrollProgress(5000, 800), 1);
  assert.equal(scrollProgress(10, 0), 0);
  assert.equal(scrollProgress(NaN, 800), 0);
});

t("static composition: SVG, decorative, shows only the real skills it was given", () => {
  const names = ["React", "Next.js", "Docker", "Git", "Python", "MySQL", "Linux", "Figma", "Java", "Go"];
  const html = renderToStaticMarkup(
    <StaticUniverse skills={names.map((name, i) => ({ name, group: i % 3, category: "C" }))} />,
  );
  assert.match(html, /<svg/);
  assert.match(html, /aria-hidden="true"/);
  const shown = [...html.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map((m) => m[1]);
  assert.ok(shown.length >= 4, "the skills facing the viewer are listed");
  assert.ok(shown.every((n) => names.includes(n)), "never invents labels");
  assert.ok(!/<animate|@keyframes/.test(html), "the still version has no animation");
});

t(
  "static composition: coordinates are rounded, so server and browser markup always match (no hydration error)",
  () => {
    const html = renderToStaticMarkup(
      <StaticUniverse
        skills={Array.from({ length: 20 }, (_, i) => ({ name: `S${i}`, group: i % 3, category: "C" }))}
      />,
    );
    const nums = [
      ...html.matchAll(/(?:x|y|cx|cy|rx|ry|opacity)="(-?\d+\.\d+)"/g),
    ].map((m) => m[1]);
    for (const n of [...html.matchAll(/points="([^"]+)"/g)].flatMap((m) => m[1].split(/[ ,]/)))
      assert.ok((n.split(".")[1] ?? "").length <= 2, `${n} has too many decimals`);
    assert.ok(nums.length > 5);
    for (const n of nums)
      assert.ok(n.split(".")[1].length <= 3, `${n} has too many decimals`);
  },
);

t("wiring: lazy, client-only, with fallbacks; hero option exists", () => {
  const hv = read("src/components/three/hero-visual.tsx");
  assert.match(
    hv,
    /dynamic\(\(\) => import\("\.\/developer-universe"\), \{ ssr: false \}\)/,
  );
  assert.match(hv, /requestIdleCallback/);
  assert.match(hv, /prefers-reduced-motion: reduce/);
  assert.match(hv, /componentDidCatch/);
  const du = read("src/components/three/developer-universe.tsx");
  assert.match(du, /webglcontextlost/);
  assert.match(du, /frameloop=\{active \? "always" : "never"\}/);
  assert.match(du, /PerformanceMonitor/);
  assert.match(read("src/lib/home/sections.ts"), /showUniverse/);
  assert.match(read("src/components/home/home-sections.tsx"), /<HeroVisual/);
  assert.ok(
    !/three/.test(
      read("src/components/home/home-sections.tsx").replace(/three\/hero-visual/g, ""),
    ),
    "the server page imports no three.js",
  );
});

t(
  "labels are plain DOM, not drei <Html> (which unmounts a root during render under React 19)",
  () => {
    const du = read("src/components/three/developer-universe.tsx");
    assert.ok(
      !/\bHtml\b/.test(du.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "")),
      "no drei Html",
    );
    assert.match(du, /data-universe-label/);
  },
);

console.log(`\n${passed} universe checks passed`);
