/** Offline checks for the availability status (resolution, validation, badge, wiring). Run: npm run test:availability */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { AvailabilityBadge } from "../src/components/ui/availability-badge";
import {
  AVAILABILITY_STATUSES,
  DEFAULT_LABELS,
  MAX_LABEL,
  STATUS_OPTION_LABEL,
  STATUS_TONE,
  cleanLabel,
  isAvailabilityStatus,
  resolveAvailability,
} from "../src/lib/availability";
import { siteSettingsInput } from "../src/lib/validation/content";
import { loadSeed } from "../src/seed";

let passed = 0;
const t = (name: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  ", name);
};
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const statusInput = siteSettingsInput.pick({
  currentStatus: true,
  currentStatusLabel: true,
});

console.log("Statuses");
t(
  "the four spec statuses exist, each with an option name, default label and tone",
  () => {
    assert.deepEqual(
      [...AVAILABILITY_STATUSES],
      ["employed_office", "employed_remote", "open_to_work", "freelance_available"],
    );
    for (const s of AVAILABILITY_STATUSES) {
      assert.ok(STATUS_OPTION_LABEL[s].length > 3);
      assert.ok(DEFAULT_LABELS[s].length > 3);
      assert.ok(["open", "busy"].includes(STATUS_TONE[s]));
    }
  },
);
t("default wording matches the spec examples", () => {
  assert.equal(DEFAULT_LABELS.employed_office, "Currently working full-time");
  assert.equal(DEFAULT_LABELS.employed_remote, "Working remotely");
  assert.equal(DEFAULT_LABELS.open_to_work, "Open to new opportunities");
  assert.equal(
    DEFAULT_LABELS.freelance_available,
    "Available for freelance / contract work",
  );
});
t("isAvailabilityStatus accepts only the four values", () => {
  for (const s of AVAILABILITY_STATUSES) assert.equal(isAvailabilityStatus(s), true);
  for (const x of ["", "OPEN_TO_WORK", "hired", undefined, null, 3, {}])
    assert.equal(isAvailabilityStatus(x), false);
});

console.log("Resolution");
t(
  "nothing stored (or an unknown value) shows nothing: the status is never hardcoded",
  () => {
    assert.equal(resolveAvailability({}), null);
    assert.equal(resolveAvailability({ currentStatusLabel: "Hello" }), null);
    assert.equal(resolveAvailability({ currentStatus: "retired" }), null);
    assert.equal(resolveAvailability({ currentStatus: "" }), null);
  },
);
t("a status without a label uses the default wording", () => {
  const a = resolveAvailability({ currentStatus: "open_to_work" })!;
  assert.deepEqual(
    [a.status, a.label, a.tone],
    ["open_to_work", DEFAULT_LABELS.open_to_work, "open"],
  );
  assert.equal(resolveAvailability({ currentStatus: "employed_remote" })!.tone, "busy");
});
t("a custom label wins, blank or whitespace-only labels fall back", () => {
  assert.equal(
    resolveAvailability({
      currentStatus: "open_to_work",
      currentStatusLabel: "  Open to roles from January ",
    })!.label,
    "Open to roles from January",
  );
  for (const blank of ["", "   ", "​​", "\n\t"])
    assert.equal(
      resolveAvailability({ currentStatus: "open_to_work", currentStatusLabel: blank })!
        .label,
      DEFAULT_LABELS.open_to_work,
    );
});
t("labels are cleaned: control and zero-width characters, spacing, length", () => {
  assert.equal(cleanLabel("a‮b\u0000c\n\nd   e"), "a b c d e");
  assert.equal(cleanLabel("x".repeat(500)).length, MAX_LABEL);
});
t("the update time is passed through", () => {
  assert.equal(
    resolveAvailability({
      currentStatus: "open_to_work",
      currentStatusUpdatedAt: "2026-11-02T10:00:00.000Z",
    })!.updatedAt,
    "2026-11-02T10:00:00.000Z",
  );
});

console.log("Validation");
t("accepts each status, with or without a label, and a blank is 'not set'", () => {
  for (const s of AVAILABILITY_STATUSES) {
    assert.equal(statusInput.parse({ currentStatus: s }).currentStatus, s);
    assert.equal(
      statusInput.parse({ currentStatus: s, currentStatusLabel: "  Custom  " })
        .currentStatusLabel,
      "Custom",
    );
  }
  assert.equal(statusInput.parse({}).currentStatus, undefined);
});
t("rejects unknown statuses and over-long labels", () => {
  assert.equal(statusInput.safeParse({ currentStatus: "hired" }).success, false);
  assert.equal(
    statusInput.safeParse({
      currentStatus: "open_to_work",
      currentStatusLabel: "x".repeat(121),
    }).success,
    false,
  );
  assert.equal(
    statusInput.safeParse({ currentStatus: "open_to_work", currentStatusLabel: 5 })
      .success,
    false,
  );
});
t("the full settings schema still accepts the seeded settings (no status stored)", () => {
  const seed = loadSeed();
  assert.equal(siteSettingsInput.safeParse(seed.settings).success, true);
  assert.equal(
    (seed.settings as Record<string, unknown>).currentStatus,
    undefined,
    "seed must not hardcode a status",
  );
});

console.log("Badge");
t("renders nothing without a status", () => {
  assert.equal(renderToStaticMarkup(<AvailabilityBadge availability={null} />), "");
});
t(
  "renders the label as text (not colour alone), with a screen-reader prefix and a decorative dot",
  () => {
    const html = renderToStaticMarkup(
      <AvailabilityBadge
        availability={{ label: "Open to new opportunities", tone: "open" }}
      />,
    );
    assert.match(html, /Open to new opportunities/);
    assert.match(html, /sr-only[^>]*>Status: </);
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /text-accent /);
  },
);
t("busy and open use different accents; compact is smaller", () => {
  const busy = renderToStaticMarkup(
    <AvailabilityBadge availability={{ label: "x", tone: "busy" }} />,
  );
  assert.match(busy, /text-accent-2/);
  const compact = renderToStaticMarkup(
    <AvailabilityBadge availability={{ label: "x", tone: "open" }} compact />,
  );
  assert.match(compact, /text-xs/);
});
t("the dot variant keeps the text for assistive tech and as a tooltip", () => {
  const html = renderToStaticMarkup(
    <AvailabilityBadge availability={{ label: "Working remotely", tone: "busy" }} dot />,
  );
  assert.match(html, /role="img"/);
  assert.match(html, /aria-label="Status: Working remotely"/);
  assert.match(html, /title="Working remotely"/);
  assert.ok(!html.includes(">Working remotely<"), "no visible text");
});
t("labels are escaped", () => {
  const html = renderToStaticMarkup(
    <AvailabilityBadge
      availability={{ label: "<img src=x onerror=alert(1)>", tone: "open" }}
    />,
  );
  assert.ok(!html.includes("<img"), html);
});

console.log("Wiring (static checks)");
t(
  "header, hero and contact page all read the status from settings, not from constants",
  () => {
    assert.match(
      read("src/app/(site)/layout.tsx"),
      /resolveAvailability\(settings\)/,
    );
    assert.match(read("src/components/layout/site-nav.tsx"), /AvailabilityBadge/);
    assert.match(
      read("src/components/home/home-sections.tsx"),
      /resolveAvailability\(s\)/,
    );
    assert.match(read("src/app/(site)/contact/page.tsx"), /resolveAvailability\(s\)/);
  },
);
t(
  "the boot sequence gets a public JSON endpoint that exposes nothing beyond the badge",
  () => {
    const src = read("src/app/api/availability/route.ts");
    assert.match(src, /export async function GET/);
    assert.ok(!/POST|PATCH|DELETE|PUT/.test(src), "read-only");
    assert.ok(
      !/email|phone|process\.env/.test(src),
      "no settings or secrets in the response",
    );
  },
);
t(
  "the editor action is admin-guarded and the settings form does not manage the status fields",
  () => {
    assert.match(read("src/lib/admin/availability-actions.ts"), /await requireAdmin\(\)/);
    const fields = read("src/lib/admin/fields.ts");
    assert.ok(
      !/currentStatus/.test(fields),
      "saving Site settings can't wipe the status",
    );
  },
);

console.log(`\n${passed} availability checks passed`);
