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
  isoProject,
  layerTargetY,
  pickLayers,
  slotOf,
  stackPose,
} from "../src/lib/stack-layers";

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
  assert.ok(QUALITY.lite.perLayer < QUALITY.full.perLayer);
  assert.equal(QUALITY.lite.hover, false);
});

t("layers: real skills only, admin order, Other last, capped at 4 layers and per layer", () => {
  const out = pickLayers(
    [
      { category: "Other", skills: ["OOP"] },
      { category: "Languages", skills: ["Go", "TypeScript", "C#", "Rust", "Zig"] },
      { category: "Empty", skills: [] },
      { category: "Databases", skills: ["MongoDB", "MongoDB"] },
      { category: "Tools", skills: ["Git"] },
      { category: "Frameworks", skills: ["React"] },
    ],
    3,
  );
  assert.deepEqual(out.map((l) => l.title), ["Languages", "Databases", "Tools", "Frameworks"]);
  assert.deepEqual(out[0].skills, ["TypeScript", "Go", "C#"], "preferred first, capped");
  assert.deepEqual(out[1].skills, ["MongoDB"], "deduplicated");
  assert.ok(!out.some((l) => l.skills.includes("Angular")), "never invents skills");
  assert.deepEqual(pickLayers([], 4), []);
});
t("slots: inside the slab and distinct", () => {
  for (const count of [1, 2, 3, 4]) {
    const pts = Array.from({ length: count }, (_, i) => slotOf(i, count));
    assert.equal(new Set(pts.map((p) => `${p.x},${p.z}`)).size, count);
    for (const p of pts) assert.ok(Math.abs(p.x) < 2.3 && Math.abs(p.z) < 1.6);
  }
});
t("layers: first on top, evenly spaced, open a gap around the hovered one, drift apart on scroll", () => {
  assert.ok(layerTargetY(0, 4) > layerTargetY(1, 4));
  assert.ok(layerTargetY(0, 4) - layerTargetY(1, 4) > 1);
  assert.equal(layerTargetY(0, 3) + layerTargetY(2, 3), 0, "centred");
  assert.ok(layerTargetY(0, 4, 0, 2) > layerTargetY(0, 4, 0, null), "layers above rise");
  assert.ok(layerTargetY(3, 4, 0, 2) < layerTargetY(3, 4, 0, null), "layers below sink");
  assert.ok(layerTargetY(0, 4, 1) > layerTargetY(0, 4, 0));
});
t("pose: gentle, bounded motion; scroll pulls the camera back", () => {
  const p = stackPose(5, -5, 0, 3);
  assert.ok(Math.abs(p.rotY - 0.6) <= 0.3 + 0.1 + 1e-9 && Math.abs(p.rotX) <= 0.08 + 1e-9);
  assert.ok(stackPose(0, 0, 1, 0).camZ > stackPose(0, 0, 0, 0).camZ);
});
t("iso projection is rounded and puts higher points higher on screen", () => {
  const a = isoProject(0, 1, 0, 44);
  const b = isoProject(0, 0, 0, 44);
  assert.ok(a.y < b.y);
  assert.ok(String(a.x).split(".")[1]?.length ?? 0 <= 2);
});
t("scroll progress is clamped and safe", () => {
  assert.equal(scrollProgress(-50, 800), 0);
  assert.equal(scrollProgress(400, 800), 0.5);
  assert.equal(scrollProgress(5000, 800), 1);
  assert.equal(scrollProgress(10, 0), 0);
  assert.equal(scrollProgress(NaN, 800), 0);
});

t("static composition: SVG, decorative, shows real labels only", () => {
  const html = renderToStaticMarkup(
    <StaticUniverse layers={[{ title: "Frameworks", skills: ["React", "Next.js"] }]} />,
  );
  assert.match(html, /<svg/);
  assert.match(html, /aria-hidden="true"/);
  assert.ok(html.includes(">React<") && html.includes(">Next.js<") && html.includes(">Frameworks<"));
  assert.ok(!html.includes("Angular"));
  assert.ok(!/<animate|@keyframes/.test(html), "the still version has no animation");
});

t(
  "static composition: coordinates are rounded, so server and browser markup always match (no hydration error)",
  () => {
    const html = renderToStaticMarkup(
      <StaticUniverse
        layers={[
          { title: "L1", skills: ["A", "B", "C", "D"] },
          { title: "L2", skills: ["E", "F", "G"] },
          { title: "L3", skills: ["H"] },
        ]}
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
