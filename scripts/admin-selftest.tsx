/** Offline checks for the admin CMS logic and form rendering. Run: npm run test:admin */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { EntityForm } from "../src/components/admin/entity-form";
import { ToastProvider } from "../src/components/ui/toast";
import { allFields, sectionsByEntity, type EntityKey } from "../src/lib/admin/fields";
import {
  buildUpdate,
  fieldErrors,
  isObjectId,
  orderAssignments,
  parseFields,
  rawValues,
  slugify,
  toFormValues,
} from "../src/lib/admin/form";
import {
  certificateInput,
  educationInput,
  experienceInput,
  projectInput,
  siteSettingsInput,
  skillInput,
} from "../src/lib/validation/content";
import { loadSeed } from "../src/seed";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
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
const json = (x: unknown) =>
  x === undefined ? undefined : JSON.parse(JSON.stringify(x));

const seed = loadSeed();
const schemas = {
  project: projectInput,
  experience: experienceInput,
  skill: skillInput,
  education: educationInput,
  certificate: certificateInput,
  settings: siteSettingsInput,
};
const samples: Record<EntityKey, Record<string, unknown>[]> = {
  project: seed.projects,
  experience: seed.experience,
  skill: seed.skills.slice(0, 3),
  education: seed.education,
  certificate: seed.certificates,
  settings: [seed.settings],
};

console.log("Parsing");
t("slugify handles spaces, symbols, accents and edges", () => {
  assert.equal(
    slugify("AI-Powered Oral Cancer Detection & Segmentation Platform"),
    "ai-powered-oral-cancer-detection-segmentation-platform",
  );
  assert.equal(slugify("  Café  Déjà vu!! "), "cafe-deja-vu");
  assert.equal(slugify("---"), "");
});
t("parseFields: text, lines, pairs, number, checkbox, blanks", () => {
  const fields = [
    { name: "a", label: "a", kind: "text" as const },
    { name: "b", label: "b", kind: "lines" as const },
    {
      name: "c",
      label: "c",
      kind: "pairs" as const,
      pairKeys: ["name", "level"] as [string, string],
    },
    { name: "d", label: "d", kind: "number" as const },
    { name: "e", label: "e", kind: "checkbox" as const },
    { name: "f", label: "f", kind: "checkbox" as const },
    { name: "g", label: "g", kind: "date" as const },
  ];
  const out = parseFields(
    fields,
    fd({
      a: "  hi  ",
      b: " one \r\n\r\n two\n",
      c: "Arabic | Native\nEnglish|Fluent | very\nBare",
      d: "2024",
      e: "on",
      g: "",
    }),
  );
  assert.deepEqual(out, {
    a: "hi",
    b: ["one", "two"],
    c: [
      { name: "Arabic", level: "Native" },
      { name: "English", level: "Fluent | very" },
      { name: "Bare", level: "" },
    ],
    d: 2024,
    e: true,
    f: false,
    g: undefined,
  });
  assert.equal(parseFields(fields, fd({ d: "" })).d, undefined);
});
t("rawValues echoes submitted strings and checkbox state", () => {
  const f = [
    { name: "x", label: "x", kind: "text" as const },
    { name: "y", label: "y", kind: "checkbox" as const },
  ];
  assert.deepEqual(rawValues(f, fd({ x: " keep ", y: "on" })), { x: " keep ", y: "on" });
  assert.deepEqual(rawValues(f, fd({})), { x: "", y: "" });
});

console.log("Round trip: stored data -> form values -> FormData -> validated input");
for (const key of Object.keys(samples) as EntityKey[]) {
  t(`${key}: every seed item survives the form round trip`, () => {
    const fields = allFields(key);
    for (const item of samples[key]) {
      const values = toFormValues(fields, item);
      const parsed = schemas[key].parse(parseFields(fields, fd(values)));
      const expected = schemas[key].parse(item);
      const managed = fields.map((f) => f.name);
      for (const k of managed)
        assert.deepEqual(
          json((parsed as Record<string, unknown>)[k]),
          json((expected as Record<string, unknown>)[k]),
          `${key}.${k}`,
        );
    }
  });
}

console.log("Validation messages");
t("blank required fields are reported per field", () => {
  const r = projectInput.safeParse(
    parseFields(allFields("project"), fd({ published: "on" })),
  );
  assert.equal(r.success, false);
  const e = fieldErrors(r.error!);
  assert.ok(e.title && e.shortDescription && e.category, JSON.stringify(e));
});
t("end date before start date is reported on endDate", () => {
  const r = experienceInput.safeParse(
    parseFields(
      allFields("experience"),
      fd({ company: "A", role: "B", startDate: "2026-05-01", endDate: "2026-01-01" }),
    ),
  );
  assert.equal(
    fieldErrors(r.error!).endDate,
    "End date must not be before the start date",
  );
});
t("a past role needs an end date unless it is current", () => {
  const f = allFields("experience");
  assert.equal(
    experienceInput.safeParse(
      parseFields(f, fd({ company: "A", role: "B", startDate: "2026-01-01" })),
    ).success,
    false,
  );
  assert.equal(
    experienceInput.safeParse(
      parseFields(
        f,
        fd({ company: "A", role: "B", startDate: "2026-01-01", current: "on" }),
      ),
    ).success,
    true,
  );
});
t("bad URLs, slugs, years and emails are rejected", () => {
  const p = parseFields(
    allFields("project"),
    fd({
      title: "T",
      slug: "Bad Slug!",
      shortDescription: "d",
      category: "c",
      githubUrl: "not a url",
    }),
  );
  const e = fieldErrors(projectInput.safeParse(p).error!);
  assert.ok(e.slug && e.githubUrl);
  assert.ok(
    fieldErrors(
      educationInput.safeParse(
        parseFields(
          allFields("education"),
          fd({ school: "S", degree: "D", startYear: "2026", endYear: "2022" }),
        ),
      ).error!,
    ).endYear,
  );
  assert.ok(
    fieldErrors(siteSettingsInput.safeParse({ ...seed.settings, email: "nope" }).error!)
      .email,
  );
});
t(
  "HTML in text is stored as plain text, not interpreted (React escapes on render)",
  () => {
    const r = projectInput.parse(
      parseFields(
        allFields("project"),
        fd({
          title: "<script>alert(1)</script>",
          shortDescription: "d",
          category: "c",
          slug: "s",
        }),
      ),
    );
    assert.equal(r.title, "<script>alert(1)</script>");
    const html = renderToStaticMarkup(<span>{r.title}</span>);
    assert.ok(!html.includes("<script>"));
  },
);

console.log("Update building and ordering");
t("buildUpdate unsets blanked optional fields but keeps false and []", () => {
  const { set, unset } = buildUpdate(
    {
      title: "T",
      overview: undefined,
      featured: false,
      features: [],
      endDate: undefined,
      order: 0,
    },
    ["title", "overview", "featured", "features", "endDate"],
  );
  assert.deepEqual(set, { title: "T", featured: false, features: [] });
  assert.deepEqual(unset, { overview: 1, endDate: 1 });
});
t("buildUpdate never touches fields the form does not manage", () => {
  const { set, unset } = buildUpdate({ title: "T", order: 99, resumeUrl: "x" }, [
    "title",
  ]);
  assert.deepEqual(set, { title: "T" });
  assert.deepEqual(unset, {});
});
t("orderAssignments numbers the new order from a base", () => {
  assert.deepEqual(orderAssignments(["a", "b", "c"]), [
    { id: "a", order: 1 },
    { id: "b", order: 2 },
    { id: "c", order: 3 },
  ]);
  assert.deepEqual(
    orderAssignments(["x", "y"], 100).map((o) => o.order),
    [100, 101],
  );
});
t("isObjectId accepts 24-hex ids only", () => {
  assert.ok(isObjectId("507f1f77bcf86cd799439011"));
  for (const bad of [
    "",
    "123",
    "507f1f77bcf86cd79943901z",
    "../etc/passwd",
    { $ne: 1 },
    null,
    "507f1f77bcf86cd7994390111",
  ])
    assert.equal(isObjectId(bad), false);
});

console.log("Form rendering");
for (const key of Object.keys(sectionsByEntity) as EntityKey[]) {
  t(`${key}: form renders every field, prefilled, with a datalist when needed`, () => {
    const fields = allFields(key);
    const values = toFormValues(fields, json(samples[key][0]));
    const html = renderToStaticMarkup(
      <ToastProvider>
        <EntityForm
          sections={sectionsByEntity[key]}
          initial={values}
          action={async () => ({})}
          datalists={{ categories: ["Languages", "Tools"] }}
        />
      </ToastProvider>,
    );
    for (const f of fields)
      assert.ok(html.includes(`name="${f.name}"`), `missing ${f.name}`);
    const labels = (html.match(/<label/g) ?? []).length;
    assert.ok(labels >= fields.length, "every field has a label");
    assert.ok(html.includes("Languages"), "datalist rendered");
    const first = fields.find((f) => f.kind === "text" && values[f.name]);
    if (first)
      assert.ok(
        html.includes(`value="${values[first.name].replace(/&/g, "&amp;")}"`),
        `prefill ${first.name}`,
      );
  });
}
t("a pristine form is prefilled and shows no error alert", () => {
  const html = renderToStaticMarkup(
    <ToastProvider>
      <EntityForm
        sections={sectionsByEntity.education}
        initial={{ school: "S" }}
        action={async () => ({})}
      />
    </ToastProvider>,
  );
  assert.ok(html.includes('value="S"'));
  assert.ok(!html.includes('role="alert"'));
});
t(
  "published checkbox is checked for a published project and unchecked for a draft",
  () => {
    const render = (published: string) =>
      renderToStaticMarkup(
        <ToastProvider>
          <EntityForm
            sections={sectionsByEntity.project}
            initial={{ title: "T", published }}
            action={async () => ({})}
          />
        </ToastProvider>,
      );
    const on = render("on"),
      off = render("");
    assert.ok(
      /name="published"[^>]*checked/.test(on) || /checked[^>]*name="published"/.test(on),
    );
    assert.ok(
      !(
        /name="published"[^>]*checked/.test(off) ||
        /checked[^>]*name="published"/.test(off)
      ),
    );
  },
);

console.log("Authorization guard");
for (const file of [
  "actions.ts",
  "media-actions.ts",
  "messages-actions.ts",
  "analytics-actions.ts",
  "subscribers-actions.ts",
  "availability-actions.ts",
]) {
  t(
    `every exported server action in ${file} calls requireAdmin() before touching input or the database`,
    () => {
      const src = readFileSync(
        new URL(`../src/lib/admin/${file}`, import.meta.url),
        "utf8",
      );
      const chunks = src.split(/^export async function /m).slice(1);
      assert.ok(chunks.length >= 1, "found the exported actions");
      for (const chunk of chunks) {
        const name = chunk.slice(0, chunk.indexOf("(")).trim();
        const guard = chunk.indexOf("await requireAdmin()");
        assert.ok(guard !== -1, `${name} never calls requireAdmin()`);
        for (const risky of [
          "connectDb(",
          "isDbConfigured(",
          "fd.get(",
          "parseFields(",
          "safeParse(",
          "redirect(",
          ".updateOne(",
          ".deleteOne(",
          ".updateMany(",
        ]) {
          const at = chunk.indexOf(risky);
          assert.ok(
            at === -1 || guard < at,
            `${name}: ${risky} runs before requireAdmin()`,
          );
        }
      }
      assert.equal(
        [...src.matchAll(/^export (?!async function|type )/gm)].length,
        0,
        "a 'use server' file may only export async functions",
      );
    },
  );
}
t("every /api/admin route handler is wrapped in withAdmin()", () => {
  const walk = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? walk(p) : p.endsWith("route.ts") ? [p] : [];
    });
  const files = walk(fileURLToPath(new URL("../src/app/api/admin", import.meta.url)));
  assert.ok(files.length >= 4, "found admin routes");
  for (const f of files) {
    const exports = [
      ...readFileSync(f, "utf8").matchAll(
        /^export const (GET|POST|PUT|PATCH|DELETE) = (.*)$/gm,
      ),
    ];
    assert.ok(exports.length > 0, `${f} exports no handler`);
    for (const [, method, rhs] of exports)
      assert.ok(
        rhs.startsWith("withAdmin"),
        `${f} ${method} is not wrapped in withAdmin`,
      );
  }
});

console.log(`\n${passed} admin checks passed`);
