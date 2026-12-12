/** Offline checks for the Home page builder logic. Run: npm run test:home */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { EntityForm } from "../src/components/admin/entity-form";
import { ToastProvider } from "../src/components/ui/toast";
import { parseFields, toFormValues } from "../src/lib/admin/form";
import { allFieldsOf } from "../src/lib/home/helpers";
import {
  HOME_SECTION_KEYS,
  contentSchemas,
  defaultSections,
  homeFieldSections,
  isExternalHref,
  isHomeSectionKey,
  isSafeHref,
  mergeSections,
  sectionMeta,
} from "../src/lib/home/sections";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  ", name);
};
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

console.log("Links");
t("accepts internal paths and https links", () => {
  for (const ok of [
    "/",
    "/projects",
    "/projects/yoom",
    "/contact?topic=hire",
    "/about#skills",
    "https://github.com/momen-tarek111",
    "https://example.com/a?b=1#c",
  ])
    assert.ok(isSafeHref(ok), ok);
});
t("rejects javascript:, data:, protocol-relative, http, and malformed links", () => {
  for (const bad of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>",
    "//evil.example",
    "http://example.com",
    "ftp://x",
    "mailto:a@b.c",
    "projects",
    "",
    " /projects",
    "/pro jects",
    "/a<b",
    "https://exa mple.com",
    'https://x.com/"onmouseover=1',
    "/\\evil.example",
  ])
    assert.equal(isSafeHref(bad), false, JSON.stringify(bad));
  assert.equal(isExternalHref("https://x.com"), true);
  assert.equal(isExternalHref("/x"), false);
});

console.log("Defaults and schemas");
for (const key of HOME_SECTION_KEYS) {
  t(`${key}: default content is valid`, () => {
    assert.ok(contentSchemas[key].safeParse(defaultSections[key].content).success);
  });
}
t("defaults are in a strict, unique order starting with the hero", () => {
  const orders = HOME_SECTION_KEYS.map((k) => defaultSections[k].order);
  assert.deepEqual(
    orders,
    [...orders].sort((a, b) => a - b),
  );
  assert.equal(new Set(orders).size, orders.length);
  assert.equal(HOME_SECTION_KEYS[0], "hero");
});
t("only the hero is locked visible", () => {
  assert.deepEqual(
    HOME_SECTION_KEYS.filter((k) => sectionMeta[k].lockedVisible),
    ["hero"],
  );
});
t("schemas reject bad input with field-level messages", () => {
  const bad = {
    ...defaultSections.hero.content,
    primaryHref: "javascript:alert(1)",
    secondaryLabel: "",
  };
  const r = contentSchemas.hero.safeParse(bad);
  assert.equal(r.success, false);
  assert.deepEqual(
    new Set(r.error!.issues.map((i) => i.path[0])),
    new Set(["primaryHref", "secondaryLabel"]),
  );
  assert.equal(
    contentSchemas.projects.safeParse({ ...defaultSections.projects.content, limit: 9 })
      .success,
    false,
  );
  assert.equal(
    contentSchemas.projects.safeParse({ ...defaultSections.projects.content, limit: 0 })
      .success,
    false,
  );
  assert.equal(
    contentSchemas.projects.safeParse({ ...defaultSections.projects.content, limit: 2.5 })
      .success,
    false,
  );
  assert.equal(
    contentSchemas.experience.safeParse({
      ...defaultSections.experience.content,
      limit: 11,
    }).success,
    false,
  );
  assert.equal(
    contentSchemas.about.safeParse({
      ...defaultSections.about.content,
      heading: "x".repeat(81),
    }).success,
    false,
  );
});
t("selected mode needs at least one project; ids are validated", () => {
  const base = { ...defaultSections.projects.content, mode: "selected" as const };
  assert.equal(
    contentSchemas.projects.safeParse({ ...base, projectIds: [] }).success,
    false,
  );
  assert.equal(
    contentSchemas.projects.safeParse({
      ...base,
      projectIds: ["507f1f77bcf86cd799439011"],
    }).success,
    true,
  );
  assert.equal(
    contentSchemas.projects.safeParse({ ...base, projectIds: ["seed:quick-show"] })
      .success,
    true,
  );
  assert.equal(
    contentSchemas.projects.safeParse({ ...base, projectIds: ["../etc"] }).success,
    false,
  );
  assert.equal(
    contentSchemas.projects.safeParse({
      ...base,
      projectIds: Array(7).fill("507f1f77bcf86cd799439011"),
    }).success,
    false,
  );
  assert.equal(
    contentSchemas.projects.safeParse({ ...base, mode: "featured", projectIds: [] })
      .success,
    true,
  );
});
t("HTML in text fields is kept as plain text and escaped on render", () => {
  const r = contentSchemas.education.parse({ heading: "<img src=x onerror=alert(1)>" });
  assert.equal(r.heading, "<img src=x onerror=alert(1)>");
  assert.ok(!renderToStaticMarkup(<h2>{r.heading}</h2>).includes("<img"));
});

console.log("Merging stored sections with defaults");
t("with nothing stored, the defaults are returned in order", () => {
  const m = mergeSections([]);
  assert.deepEqual(
    m.map((s) => s.key),
    [...HOME_SECTION_KEYS],
  );
  assert.ok(m.every((s) => s.visible));
});
t(
  "stored visibility and order win; hidden sections stay in the list for the admin",
  () => {
    const m = mergeSections([
      { key: "skills", visible: false, order: 1.5 },
      { key: "contact", order: 0 },
    ]);
    assert.equal(m[0].key, "contact");
    assert.deepEqual(
      m.slice(0, 3).map((s) => s.key),
      ["contact", "hero", "skills"],
    );
    assert.equal(m.find((s) => s.key === "skills")!.visible, false);
  },
);
t("the hero can never be hidden", () => {
  assert.equal(
    mergeSections([{ key: "hero", visible: false }]).find((s) => s.key === "hero")!
      .visible,
    true,
  );
});
t("invalid stored content falls back to the default and is reported", () => {
  const bad: string[] = [];
  const m = mergeSections(
    [{ key: "about", content: { heading: "", ctaHref: "javascript:x" } }],
    (k) => bad.push(k),
  );
  assert.deepEqual(
    m.find((s) => s.key === "about")!.content,
    defaultSections.about.content,
  );
  assert.deepEqual(bad, ["about"]);
});
t(
  "partial stored content is completed from defaults (so new fields never break old data)",
  () => {
    const m = mergeSections([
      { key: "experience", content: { heading: "Work history" } },
    ]);
    assert.deepEqual(m.find((s) => s.key === "experience")!.content, {
      ...defaultSections.experience.content,
      heading: "Work history",
    });
  },
);
t("unknown keys, junk orders and non-object content are ignored safely", () => {
  const m = mergeSections([
    { key: "nope", order: 0 },
    { key: "skills", order: Number.NaN, content: "string" },
    { key: "education", order: Infinity },
  ]);
  assert.equal(m.length, HOME_SECTION_KEYS.length);
  assert.equal(m.find((s) => s.key === "skills")!.order, defaultSections.skills.order);
  assert.equal(
    m.find((s) => s.key === "education")!.order,
    defaultSections.education.order,
  );
});
t("equal orders keep the default order (stable)", () => {
  const m = mergeSections(HOME_SECTION_KEYS.map((key) => ({ key, order: 5 })));
  assert.deepEqual(
    m.map((s) => s.key),
    [...HOME_SECTION_KEYS],
  );
});
t("isHomeSectionKey whitelists only real keys", () => {
  assert.ok(isHomeSectionKey("hero"));
  for (const bad of ["", "Hero", "__proto__", "constructor", "../x", null, undefined, 3])
    assert.equal(isHomeSectionKey(bad), false);
});

console.log("Forms");
for (const key of HOME_SECTION_KEYS) {
  t(
    `${key}: defaults survive the form round trip and the form renders every field`,
    () => {
      const fields = allFieldsOf(homeFieldSections[key]);
      const values = toFormValues(
        fields,
        defaultSections[key].content as unknown as Record<string, unknown>,
      );
      const parsed = contentSchemas[key].parse(parseFields(fields, fd(values)));
      assert.deepEqual(
        JSON.parse(JSON.stringify(parsed)),
        JSON.parse(
          JSON.stringify(contentSchemas[key].parse(defaultSections[key].content)),
        ),
      );
      const html = renderToStaticMarkup(
        <ToastProvider>
          <EntityForm
            sections={homeFieldSections[key]}
            initial={values}
            action={async () => ({})}
            projectOptions={[
              { id: "507f1f77bcf86cd799439011", title: "Quick Show", category: "App" },
            ]}
          />
        </ToastProvider>,
      );
      for (const f of fields)
        assert.ok(html.includes(`name="${f.name}"`), `missing ${f.name}`);
    },
  );
}
t("the project picker keeps its order and options in the rendered form", () => {
  const fields = allFieldsOf(homeFieldSections.projects);
  const ids = ["507f1f77bcf86cd799439022", "507f1f77bcf86cd799439011"];
  const values = {
    ...toFormValues(
      fields,
      defaultSections.projects.content as unknown as Record<string, unknown>,
    ),
    mode: "selected",
    projectIds: ids.join("\n"),
  };
  const html = renderToStaticMarkup(
    <ToastProvider>
      <EntityForm
        sections={homeFieldSections.projects}
        initial={values}
        action={async () => ({})}
        projectOptions={[
          { id: ids[1], title: "Alpha", category: "A" },
          { id: ids[0], title: "Beta", category: "B" },
          { id: "507f1f77bcf86cd799439033", title: "Gamma", category: "C" },
        ]}
      />
    </ToastProvider>,
  );
  assert.ok(
    html.indexOf("Beta") < html.indexOf("Alpha"),
    "selected projects render in saved order",
  );
  assert.ok(
    html.includes(`value="${ids.join("\n")}"`) ||
      html.includes(`value="${ids.join("&#10;")}"`) ||
      html.includes(`value="${ids.join("\n").replace("\n", "&#10;")}"`),
  );
  assert.ok(
    /<option[^>]*value="507f1f77bcf86cd799439033"/.test(html),
    "unpicked project offered in the add list",
  );
  assert.ok(
    !/<option[^>]*value="507f1f77bcf86cd799439011"/.test(html),
    "already-picked project is not offered again",
  );
});

console.log("Authorization guard");
t("every exported home server action calls requireAdmin() before anything else", () => {
  const src = readFileSync(
    new URL("../src/lib/admin/home-actions.ts", import.meta.url),
    "utf8",
  );
  const chunks = src.split(/^export async function /m).slice(1);
  assert.ok(chunks.length >= 3, "found the exported actions");
  for (const c of chunks) {
    const name = c.slice(0, c.indexOf("(")).trim(),
      guard = c.indexOf("await requireAdmin()");
    assert.ok(guard !== -1, `${name} never calls requireAdmin()`);
    for (const risky of [
      "connectDb(",
      "isDbConfigured(",
      "fd.get(",
      "parseFields(",
      "safeParse(",
      "redirect(",
      ".updateOne(",
      ".bulkWrite(",
      "isHomeSectionKey(",
    ]) {
      const at = c.indexOf(risky);
      assert.ok(at === -1 || guard < at, `${name}: ${risky} runs before requireAdmin()`);
    }
  }
  assert.equal([...src.matchAll(/^export (?!async function|type )/gm)].length, 0);
});

console.log(`\n${passed} home checks passed`);
