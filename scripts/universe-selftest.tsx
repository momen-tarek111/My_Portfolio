/** Offline checks for the Developer Universe (pure logic, static fallback, wiring). Run: npm run test:universe */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticUniverse } from "../src/components/three/static-universe";
import {
  QUALITY,
  cameraFor,
  chooseQuality,
  connections,
  layoutNodes,
  magnetPull,
  neighboursOf,
  nodePosition,
  pickLabels,
  scrollProgress,
  type QualityEnv,
} from "../src/lib/universe";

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
  assert.ok(QUALITY.lite.particles < QUALITY.full.particles);
  assert.ok(QUALITY.lite.maxNodes < QUALITY.full.maxNodes);
  assert.equal(QUALITY.lite.hover, false);
});

t("labels: real skills only, preferred first, deduped, capped", () => {
  const out = pickLabels(["Go", "TypeScript", "React", "React", " Rust ", "Next.js"], 4);
  assert.deepEqual(out, ["React", "Next.js", "TypeScript", "Go"]);
  assert.ok(!pickLabels(["Go"], 5).includes("React"), "never invents labels");
  assert.deepEqual(pickLabels([], 5), []);
});

t("layout: count, orbits, unique phases per orbit", () => {
  const l = layoutNodes(12);
  assert.equal(l.length, 12);
  assert.deepEqual(new Set(l.map((n) => n.orbit)), new Set([0, 1, 2]));
  for (const o of [0, 1, 2]) {
    const ph = l.filter((n) => n.orbit === o).map((n) => n.phase.toFixed(4));
    assert.equal(new Set(ph).size, ph.length);
  }
  assert.equal(layoutNodes(0).length, 0);
});
t("nodes move over time and spread on scroll", () => {
  const n = layoutNodes(6)[1];
  const a = nodePosition(n, 0);
  const b = nodePosition(n, 3);
  assert.notDeepEqual(a, b);
  const len = (p: { x: number; y: number; z: number }) => Math.hypot(p.x, p.y, p.z);
  assert.ok(len(nodePosition(n, 0, 1)) > len(a));
});
t("scroll progress is clamped and safe", () => {
  assert.equal(scrollProgress(-50, 800), 0);
  assert.equal(scrollProgress(400, 800), 0.5);
  assert.equal(scrollProgress(5000, 800), 1);
  assert.equal(scrollProgress(10, 0), 0);
  assert.equal(scrollProgress(NaN, 800), 0);
});
t("camera: parallax is bounded; scroll pulls back", () => {
  const c = cameraFor(5, -5, 0);
  assert.ok(Math.abs(c.x) <= 0.9 && Math.abs(c.y) <= 0.55 + 1e-9);
  assert.ok(cameraFor(0, 0, 1).z > cameraFor(0, 0, 0).z);
});
t("magnet: pulls toward pointer, capped, zero outside radius", () => {
  const p = magnetPull({ x: 1, y: 0, z: 0 }, { x: 2, y: 0 });
  assert.ok(p.x > 0 && Math.abs(p.y) < 1e-9 && p.x <= 0.6);
  assert.deepEqual(magnetPull({ x: 0, y: 0, z: 0 }, { x: 9, y: 9 }), { x: 0, y: 0 });
  assert.deepEqual(magnetPull({ x: 1, y: 1, z: 0 }, { x: 1, y: 1 }), { x: 0, y: 0 });
});
t("connections: every node joins the core; neighbours respond to hover", () => {
  const l = layoutNodes(9);
  const e = connections(l);
  for (const n of l) assert.ok(e.some(([a, b]) => a === -1 && b === n.index));
  const nb = neighboursOf(0, e);
  assert.ok(nb.size >= 1 && !nb.has(0) && !nb.has(-1));
});

t("static composition: SVG, decorative, shows real labels only", () => {
  const html = renderToStaticMarkup(<StaticUniverse labels={["React", "Next.js"]} />);
  assert.match(html, /<svg/);
  assert.match(html, /aria-hidden="true"/);
  assert.ok(html.includes(">React<") && html.includes(">Next.js<"));
  assert.ok(!html.includes("Angular"));
  assert.ok(!/<animate|@keyframes/.test(html), "the still version has no animation");
});

t(
  "static composition: coordinates are rounded, so server and browser markup always match (no hydration error)",
  () => {
    const html = renderToStaticMarkup(
      <StaticUniverse labels={["A", "B", "C", "D", "E", "F", "G", "H"]} />,
    );
    const nums = [
      ...html.matchAll(/(?:x|y|cx|cy|x1|y1|x2|y2|rx|ry|opacity)="(-?\d+\.\d+)"/g),
    ].map((m) => m[1]);
    assert.ok(nums.length > 20);
    for (const n of nums)
      assert.ok(n.split(".")[1].length <= 3, `${n} has too many decimals`);
  },
);

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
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
