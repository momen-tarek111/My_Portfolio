/** Offline checks for the motion system (pure helpers, server output is never hidden, reduced-motion wiring). Run: npm run test:motion */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { CustomCursor } from "../src/components/motion/custom-cursor";
import { GlitchText } from "../src/components/motion/glitch-text";
import { Magnetic } from "../src/components/motion/magnetic";
import { MotionProvider } from "../src/components/motion/motion-provider";
import { FadeIn, Reveal, ScaleIn, SlideIn } from "../src/components/motion/reveal";
import { StaggerContainer, StaggerItem } from "../src/components/motion/stagger";
import { TextReveal } from "../src/components/motion/text-reveal";
import { TiltCard } from "../src/components/motion/tilt-card";
import {
  MOTION,
  cursorKindFor,
  magnetFor,
  normalizedPointer,
  offsetFor,
  shouldArm,
  tiltFor,
  type CursorTarget,
} from "../src/lib/motion";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  ", name);
};
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const ssr = (node: ReactNode) =>
  renderToStaticMarkup(<MotionProvider>{node}</MotionProvider>);
const box = { left: 100, top: 100, width: 200, height: 100 };

console.log("Tokens and helpers");
t("timing tokens are sane", () => {
  assert.ok(MOTION.duration > 0.2 && MOTION.duration <= 0.8);
  assert.ok(MOTION.stagger > 0 && MOTION.stagger < 0.2);
  assert.ok(MOTION.tiltMaxDeg > 0 && MOTION.tiltMaxDeg <= 8, "tilt stays subtle");
  assert.ok(MOTION.magnetMaxPx <= 12, "magnet stays subtle");
  assert.equal(MOTION.ease.length, 4);
});
t(
  "offsetFor: 'up' starts below, 'down' above, left/right sideways, none stays put",
  () => {
    assert.deepEqual(offsetFor("up", 10), { x: 0, y: 10 });
    assert.deepEqual(offsetFor("down", 10), { x: 0, y: -10 });
    assert.deepEqual(offsetFor("left", 10), { x: 10, y: 0 });
    assert.deepEqual(offsetFor("right", 10), { x: -10, y: 0 });
    assert.deepEqual(offsetFor("none"), { x: 0, y: 0 });
  },
);
t(
  "shouldArm only for elements entirely below the fold (never what is visible at load)",
  () => {
    assert.equal(shouldArm(0, 800), false);
    assert.equal(shouldArm(799, 800), false);
    assert.equal(shouldArm(800, 800), true);
    assert.equal(shouldArm(2400, 800), true);
    assert.equal(shouldArm(-500, 800), false);
    assert.equal(shouldArm(NaN, 800), false);
    assert.equal(shouldArm(900, 0 / 0), false);
  },
);
t("normalizedPointer maps the box to -1..1 and clamps outside it", () => {
  assert.deepEqual(normalizedPointer(200, 150, box), { nx: 0, ny: 0 });
  assert.deepEqual(normalizedPointer(100, 100, box), { nx: -1, ny: -1 });
  assert.deepEqual(normalizedPointer(300, 200, box), { nx: 1, ny: 1 });
  assert.deepEqual(normalizedPointer(9999, -9999, box), { nx: 1, ny: -1 });
  assert.deepEqual(normalizedPointer(5, 5, { left: 0, top: 0, width: 0, height: 0 }), {
    nx: 0,
    ny: 0,
  });
});
t("tiltFor never exceeds the max and is zero at the centre", () => {
  assert.deepEqual(tiltFor(0, 0), { rotateX: 0, rotateY: 0 });
  for (const [nx, ny] of [
    [1, 1],
    [-1, -1],
    [5, -9],
    [0.3, 0.7],
  ]) {
    const r = tiltFor(nx, ny);
    assert.ok(
      Math.abs(r.rotateX) <= MOTION.tiltMaxDeg &&
        Math.abs(r.rotateY) <= MOTION.tiltMaxDeg,
    );
  }
  const top = tiltFor(0, -1); // pointer at the top edge: the top tips toward the viewer
  assert.ok(top.rotateX > 0);
  assert.ok(tiltFor(1, 0).rotateY > 0);
});
t(
  "magnetFor pulls toward the pointer inside the radius, is capped, and is zero outside",
  () => {
    const near = magnetFor(320, 150, box); // 20px right of the box
    assert.ok(near.x > 0 && Math.abs(near.x) <= MOTION.magnetMaxPx);
    assert.deepEqual(magnetFor(900, 900, box), { x: 0, y: 0 });
    assert.deepEqual(magnetFor(100 - 500, 150, box), { x: 0, y: 0 });
    const far = magnetFor(300 + 80, 150, box, { max: 4 });
    assert.ok(Math.abs(far.x) <= 4);
    assert.deepEqual(
      magnetFor(200, 150, box),
      { x: 0, y: 0 },
      "centred pointer: no pull",
    );
  },
);

console.log("Cursor kinds");
const target = (over: Partial<CursorTarget> = {}): CursorTarget => ({
  tag: "DIV",
  pageHost: "site.test",
  ...over,
});
t(
  "text fields and editable regions hide the custom cursor (the browser's text cursor shows)",
  () => {
    for (const tag of ["INPUT", "TEXTAREA", "SELECT"])
      assert.equal(cursorKindFor(target({ tag })), "text");
    assert.equal(cursorKindFor(target({ editable: true })), "text");
  },
);
t("project cards, internal links, external links, buttons and plain areas", () => {
  assert.equal(cursorKindFor(target({ dataCursor: "project" })), "project");
  assert.equal(
    cursorKindFor(target({ tag: "A", anchorHref: "/projects", anchorHost: "site.test" })),
    "link",
  );
  assert.equal(
    cursorKindFor(
      target({ tag: "A", anchorHref: "https://github.com/x", anchorHost: "github.com" }),
    ),
    "external",
  );
  assert.equal(
    cursorKindFor(
      target({
        tag: "A",
        anchorHref: "/x",
        anchorTarget: "_blank",
        anchorHost: "site.test",
      }),
    ),
    "external",
  );
  assert.equal(
    cursorKindFor(
      target({ tag: "SPAN", anchorHref: "https://site.test/a", anchorHost: "site.test" }),
    ),
    "link",
    "same-site absolute links are not 'external'",
  );
  assert.equal(cursorKindFor(target({ tag: "BUTTON" })), "link");
  assert.equal(cursorKindFor(target({ role: "button" })), "link");
  assert.equal(cursorKindFor(target()), "default");
});

console.log("Server output is never hidden");
const HIDDEN = /opacity:\s*0(?![.\d])|visibility:\s*hidden|display:\s*none/;
t("Reveal, FadeIn, SlideIn and ScaleIn render their children fully visible", () => {
  for (const C of [Reveal, FadeIn, ScaleIn]) {
    const html = ssr(<C>Hello world</C>);
    assert.match(html, /Hello world/);
    assert.ok(!HIDDEN.test(html), html);
  }
  const html = ssr(<SlideIn direction="left">Slide</SlideIn>);
  assert.ok(!HIDDEN.test(html) && html.includes("Slide"), html);
  assert.ok(!/transform/.test(html), "no initial offset in server HTML");
});
t(
  "StaggerContainer and StaggerItem render every item visible, with the requested tags",
  () => {
    const html = ssr(
      <StaggerContainer as="ol" className="grid">
        <StaggerItem as="li">One</StaggerItem>
        <StaggerItem as="li">Two</StaggerItem>
      </StaggerContainer>,
    );
    assert.match(html, /<ol[^>]*class="grid"/);
    assert.equal((html.match(/<li/g) ?? []).length, 2);
    assert.ok(html.includes("One") && html.includes("Two"));
    assert.ok(!HIDDEN.test(html), html);
  },
);
t(
  "TextReveal keeps the whole sentence as ordinary text with spaces between words",
  () => {
    const html = ssr(<TextReveal text="Selected projects and more" />);
    const text = html.replace(/<[^>]+>/g, "");
    assert.equal(text, "Selected projects and more");
    assert.ok(!HIDDEN.test(html), html);
  },
);
t(
  "TiltCard and Magnetic render their children unchanged on the server (effects start after hydration)",
  () => {
    const tilt = ssr(
      <TiltCard className="h-full">
        <b>Card</b>
      </TiltCard>,
    );
    assert.match(tilt, /<b>Card<\/b>/);
    assert.ok(!/rotate|perspective|preserve-3d/.test(tilt), tilt);
    const mag = ssr(
      <Magnetic>
        <a href="/x">Go</a>
      </Magnetic>,
    );
    assert.match(mag, /<a href="\/x">Go<\/a>/);
    assert.ok(!/translate/.test(mag), mag);
  },
);
t("the custom cursor renders nothing on the server", () => {
  assert.equal(ssr(<CustomCursor />), "");
});
t(
  "GlitchText carries the text twice-safe: visible text plus a data attribute for the CSS slices",
  () => {
    const html = ssr(<GlitchText text="Momen Tarek">Momen Tarek</GlitchText>);
    assert.match(html, /class="glitch"/);
    assert.match(html, /data-text="Momen Tarek"/);
    assert.ok(html.replace(/<[^>]+>/g, "") === "Momen Tarek");
  },
);

console.log("Reduced motion and safety (static checks)");
const css = read("src/app/globals.css");
t("every animated CSS rule is behind prefers-reduced-motion: no-preference", () => {
  const phase = css.slice(css.indexOf("Phase 13 motion"));
  const guarded = phase.slice(
    phase.indexOf("@media (prefers-reduced-motion: no-preference)"),
  );
  for (const sel of [".glitch::before", ".glitch:hover", "::view-transition-old(root)"]) {
    assert.ok(phase.includes(sel), `has ${sel}`);
    assert.ok(guarded.includes(sel), `${sel} is inside the no-preference block`);
  }
  assert.ok(
    !/animation:[^;]*glitch-slice/.test(
      phase.slice(0, phase.indexOf("@media (prefers-reduced-motion: no-preference)")),
    ),
    "no animation outside the guard",
  );
});
t("hidden-for-reveal elements are forced visible in print", () => {
  assert.match(css, /@media print\s*{\s*\[data-reveal\]\s*{[^}]*opacity:\s*1 !important/);
});
t("the real cursor is never hidden", () => {
  assert.ok(!/cursor:\s*none/.test(css), "no cursor:none in the stylesheet");
  const src = read("src/components/motion/custom-cursor.tsx");
  assert.ok(!/cursor:\s*none|cursor-none/.test(src));
  assert.match(src, /pointer-events-none/);
  assert.match(src, /aria-hidden/);
  assert.match(src, /finePointer: true/);
});
t(
  "components check reduced motion / pointer type, and the provider sets reducedMotion=user",
  () => {
    assert.match(
      read("src/components/motion/motion-provider.tsx"),
      /reducedMotion="user"/,
    );
    assert.match(read("src/components/motion/reveal.tsx"), /useReducedMotion\(\)/);
    assert.match(
      read("src/components/motion/page-transition.tsx"),
      /useReducedMotion\(\)/,
    );
    const hook = read("src/components/motion/use-motion.ts");
    assert.match(hook, /useReducedMotion/);
    assert.match(hook, /\(hover: hover\) and \(pointer: fine\)/);
    assert.match(read("src/lib/theme-transition.ts"), /prefers-reduced-motion: reduce/);
  },
);
t("no server-rendered 'initial hidden' state anywhere in the primitives", () => {
  for (const f of ["reveal", "stagger", "text-reveal"]) {
    const src = read(`src/components/motion/${f}.tsx`);
    assert.ok(!/initial="hidden"/.test(src), `${f} must not start hidden`);
  }
  assert.match(read("src/components/motion/reveal.tsx"), /initial=\{false\}/);
  assert.match(
    read("src/components/motion/page-transition.tsx"),
    /navigated && !reduced/,
  );
});
t(
  "motion is public-site only: nothing from the motion folder is used in the admin",
  () => {
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((n) => {
        const p = join(d, n);
        return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|ts)$/.test(p) ? [p] : [];
      });
    for (const dir of ["src/app/admin", "src/components/admin"])
      for (const f of walk(fileURLToPath(new URL(`../${dir}`, import.meta.url))))
        assert.ok(
          !/components\/motion|framer-motion/.test(readFileSync(f, "utf8")),
          `${f} uses motion`,
        );
  },
);
t(
  "the theme toggle uses the transition helper and the helper always applies the change",
  () => {
    assert.match(read("src/components/ui/theme-toggle.tsx"), /withThemeTransition/);
    const src = read("src/lib/theme-transition.ts");
    assert.equal(
      (src.match(/return apply\(\)/g) ?? []).length,
      2,
      "both instant paths call apply()",
    );
    assert.match(src, /flushSync\(apply\)/);
  },
);

console.log(`\n${passed} motion checks passed`);
