/** Phase 18 guards: SEO metadata, social cards, sitemap/robots, client bundle weight, images, reduced motion. Run: npm run test:quality */
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { DEFAULT_SOCIAL_IMAGE, pageMetadata } from "../src/lib/seo";
import { fileURLToPath } from "node:url";
let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  ", name);
};
const root = fileURLToPath(new URL("../", import.meta.url));
const read = (p: string) => readFileSync(join(root, p), "utf8");
const walk = (d: string): string[] =>
  readdirSync(join(root, d)).flatMap((n) => {
    const p = `${d}/${n}`;
    return statSync(join(root, p)).isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p] : [];
  });

// ---------- SEO ----------
t(
  "pageMetadata: canonical, matching Open Graph and Twitter tags, always an image",
  () => {
    const m = pageMetadata({ title: "Projects", description: "d", path: "/projects" });
    assert.equal(m.title, "Projects");
    assert.equal(m.alternates?.canonical, "/projects");
    const og = m.openGraph as Record<string, unknown>;
    assert.equal(og.title, "Projects — Momen Tarek");
    assert.equal(og.url, "/projects");
    assert.equal(og.type, "website");
    assert.deepEqual(og.images, [DEFAULT_SOCIAL_IMAGE]);
    const tw = m.twitter as Record<string, unknown>;
    assert.equal(tw.card, "summary_large_image");
    assert.deepEqual(tw.images, ["/opengraph-image"]);
  },
);
t("pageMetadata: absolute titles and page images are honoured", () => {
  const img = {
    url: "https://res.cloudinary.com/x/image/upload/a.jpg",
    width: 1200,
    height: 630,
    alt: "a",
  };
  const m = pageMetadata({
    title: "Momen Tarek — Dev",
    absoluteTitle: true,
    description: "d",
    path: "/",
    type: "article",
    image: img,
  });
  assert.deepEqual(m.title, { absolute: "Momen Tarek — Dev" });
  assert.equal((m.openGraph as { title: string }).title, "Momen Tarek — Dev");
  assert.deepEqual((m.openGraph as { images: unknown[] }).images, [img]);
  assert.deepEqual((m.twitter as { images: string[] }).images, [img.url]);
});
t("every indexable page builds its metadata through pageMetadata", () => {
  const pages = walk("src/app/(site)").filter((f) => f.endsWith("/page.tsx"));
  const missing: string[] = [];
  for (const f of pages) {
    const s = read(f);
    if (
      /robots:\s*\{\s*index:\s*false/.test(s) ||
      f.includes("/subscribe/") ||
      f.includes("/contact/problem")
    )
      continue;
    if (!s.includes("pageMetadata(")) missing.push(f);
  }
  assert.deepEqual(missing, []);
});
t("social card, twitter card and apple icon exist at the right size", () => {
  for (const f of ["src/app/opengraph-image.tsx", "src/app/twitter-image.tsx"]) {
    assert.ok(existsSync(join(root, f)), f);
    assert.match(read(f), /size = \{ width: 1200, height: 630 \}/);
  }
  assert.match(read("src/app/apple-icon.tsx"), /width: 180, height: 180/);
});
t("sitemap lists every public page and no private one; robots blocks the admin", () => {
  const s = read("src/app/sitemap.ts");
  for (const p of [
    '""',
    '"/projects"',
    '"/experience"',
    '"/about"',
    '"/contact"',
    '"/resume"',
    '"/privacy"',
  ])
    assert.ok(s.includes(p), p);
  assert.ok(!/admin|subscribe|showcase|design-system/.test(s));
  const r = read("src/app/robots.ts");
  assert.match(r, /disallow: \[[^\]]*"\/admin"/);
  assert.match(r, /sitemap:/);
});
t(
  "structured data: Person from settings (verified links only) and project CreativeWork + breadcrumbs",
  () => {
    const home = read("src/app/(site)/page.tsx");
    assert.match(home, /"@type": "Person"/);
    assert.ok(
      !/sameAs[^\n]*https?:\/\//.test(home),
      "sameAs must come from settings, not hardcoded",
    );
    const proj = read("src/app/(site)/projects/[slug]/page.tsx");
    assert.match(proj, /"@type": "CreativeWork"/);
    assert.match(proj, /"@type": "BreadcrumbList"/);
    assert.match(read("src/components/ui/json-ld.tsx"), /replace\(\/<\/g/);
  },
);
t("a production build with no NEXT_PUBLIC_SITE_URL warns", () =>
  assert.match(read("next.config.ts"), /\[seo\] NEXT_PUBLIC_SITE_URL is not set/),
);

// ---------- bundle ----------
const resolve = (spec: string, from: string): string | null => {
  const base = spec.startsWith("@/")
    ? `src/${spec.slice(2)}`
    : spec.startsWith(".")
      ? normalize(join(dirname(from), spec))
      : null;
  if (!base) return null;
  for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx"])
    if (existsSync(join(root, base + ext))) return base + ext;
  return null;
};
const staticImports = (f: string) => {
  const s = read(f);
  const typeOnly = new Set(
    [...s.matchAll(/^import type [^;]*?from\s+"([^"]+)"/gm)].map((m) => m[1]),
  );
  return [...s.matchAll(/^(?:import|export)\s[^;]*?from\s+"([^"]+)"/gm)]
    .map((m) => m[1])
    .filter((i) => !typeOnly.has(i));
};
const reaches = (f: string, pkg: string, seen = new Set<string>()): boolean => {
  if (seen.has(f)) return false;
  seen.add(f);
  return staticImports(f).some(
    (i) =>
      i === pkg ||
      i.startsWith(`${pkg}/`) ||
      ((r) => (r ? reaches(r, pkg, seen) : false))(resolve(i, f)),
  );
};
const clientFiles = walk("src").filter((f) =>
  /^["']use client["']/.test(read(f).trimStart()),
);
t("public client components never pull zod into the browser bundle (about 40 KB)", () => {
  const bad = clientFiles.filter((f) => !f.includes("/admin") && reaches(f, "zod"));
  assert.deepEqual(bad, []);
});
t("three.js is only reachable through the lazy 3D scene", () => {
  const importers = walk("src").filter((f) =>
    staticImports(f).some(
      (i) => i === "three" || i.startsWith("three/") || i.startsWith("@react-three/"),
    ),
  );
  assert.deepEqual(importers.sort(), ["src/components/three/developer-universe.tsx"]);
  assert.match(
    read("src/components/three/hero-visual.tsx"),
    /dynamic\(\(\) => import\("\.\/developer-universe"\), \{ ssr: false \}\)/,
  );
  assert.ok(
    !staticImports("src/components/home/home-sections.tsx").some((i) =>
      /developer-universe/.test(i),
    ),
  );
});
t("heavy client libraries stay out of the public layout's static imports", () => {
  for (const f of clientFiles.filter(
    (c) => !c.includes("/admin") && !c.includes("/three/"),
  ))
    assert.ok(!reaches(f, "three"), f);
});

// ---------- images ----------
t("responsive images carry intrinsic size, srcset and lazy loading", () => {
  const s = read("src/components/ui/responsive-image.tsx");
  assert.match(s, /width=\{/);
  assert.match(s, /height=\{/);
  assert.match(s, /srcSet=/);
  assert.match(s, /loading=/);
});

// ---------- fonts and motion ----------
t("fallback fonts are metric-matched (no layout shift on font swap)", () => {
  const css = read("src/app/globals.css");
  assert.match(css, /font-family: "Inter Fallback"[\s\S]*?size-adjust/);
  assert.match(css, /--font-sans: "Inter Variable", "Inter Fallback"/);
});
t("every CSS animation lives behind prefers-reduced-motion: no-preference", () => {
  const css = read("src/app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
  let out = "";
  let i = 0;
  while (i < css.length) {
    const m = css
      .slice(i)
      .match(/@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{/);
    if (!m || m.index === undefined) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, i + m.index);
    let depth = 1;
    let j = i + m.index + m[0].length;
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
      j++;
    }
    i = j;
  }
  const offenders = [
    ...out.matchAll(/(^|[\s;{])animation(?:-name)?:\s*(?!none)[^;]+;/g),
  ].map((m) => m[0].trim());
  assert.deepEqual(offenders, []);
});

console.log(`\n${passed} quality checks passed`);
