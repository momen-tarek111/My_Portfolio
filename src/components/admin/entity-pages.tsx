import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { sectionsByEntity, allFields, type EntityKey } from "@/lib/admin/fields";
import {
  deleteEntity,
  renameSkillCategory,
  reorderEntity,
  saveEntity,
  saveSettings,
} from "@/lib/admin/actions";
import { toFormValues } from "@/lib/admin/form";
import { type ListKey, registry } from "@/lib/admin/registry";
import {
  adminGet,
  adminList,
  adminSettings,
  isDbConfigured,
  type AdminRow,
} from "@/services/admin";
import { formatMonth } from "@/lib/utils/date";
import { pickerAssets } from "@/services/media-admin";
import { AddButton, DbRequired, PageHeader, SavedBanner } from "./admin-ui";
import { DeleteButton } from "./delete-button";
import { EntityForm } from "./entity-form";
import { ReorderList, type ReorderItem } from "./reorder-list";

type Meta = {
  title: string;
  singular: string;
  description: string;
  row: (r: AdminRow) => Omit<ReorderItem, "id" | "href">;
  itemName: (r: AdminRow) => string;
};

const hiddenBadge = (r: AdminRow, flag: "visible" | "published") =>
  r[flag] ? [] : [{ label: flag === "published" ? "Draft" : "Hidden" }];
const s = (v: unknown) => (typeof v === "string" ? v : "");

const meta: Record<ListKey, Meta> = {
  project: {
    title: "Projects",
    singular: "project",
    description: "Drag to set the order shown on the site.",
    row: (r) => ({
      title: s(r.title),
      subtitle: `${s(r.category)} · /projects/${s(r.slug)}`,
      badges: [
        ...(r.featured ? [{ label: "Featured", tone: "accent" as const }] : []),
        ...hiddenBadge(r, "published"),
      ],
    }),
    itemName: (r) => s(r.title),
  },
  experience: {
    title: "Experience",
    singular: "role",
    description: "Your work history, in the order shown on the site.",
    row: (r) => ({
      title: `${s(r.role)} · ${s(r.company)}`,
      subtitle: `${formatMonth(s(r.startDate))} – ${r.current || !r.endDate ? "Present" : formatMonth(s(r.endDate))}`,
      badges: hiddenBadge(r, "visible"),
    }),
    itemName: (r) => `${s(r.role)} at ${s(r.company)}`,
  },
  skill: {
    title: "Skills",
    singular: "skill",
    description: "Grouped by category. Drag within a category to reorder.",
    row: (r) => ({
      title: s(r.name),
      subtitle: s(r.levelLabel) || undefined,
      badges: hiddenBadge(r, "visible"),
    }),
    itemName: (r) => s(r.name),
  },
  education: {
    title: "Education",
    singular: "entry",
    description: "Degrees and schools.",
    row: (r) => ({
      title: s(r.degree),
      subtitle: `${s(r.school)} · ${r.startYear}–${r.endYear}`,
      badges: hiddenBadge(r, "visible"),
    }),
    itemName: (r) => s(r.degree),
  },
  certificate: {
    title: "Certificates",
    singular: "certificate",
    description: "Courses and certifications.",
    row: (r) => ({
      title: s(r.title),
      subtitle: s(r.issuer),
      badges: hiddenBadge(r, "visible"),
    }),
    itemName: (r) => s(r.title),
  },
};

export async function EntityListPage({
  entity,
  saved,
}: {
  entity: ListKey;
  saved?: string;
}) {
  const m = meta[entity];
  const base = registry[entity].listPath;
  const header = (
    <PageHeader
      title={m.title}
      description={m.description}
      action={<AddButton href={`${base}/new`}>Add {m.singular}</AddButton>}
    />
  );
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title={m.title} />
        {<DbRequired />}
      </>
    );

  const rows = await adminList(entity);
  const toItem = (r: AdminRow): ReorderItem => ({
    id: r.id,
    href: `${base}/${r.id}`,
    ...m.row(r),
  });

  if (rows.length === 0) {
    return (
      <>
        {header}
        <SavedBanner code={saved} />
        <EmptyState
          title={`No ${m.title.toLowerCase()} yet`}
          description="Add the first one, or run `npm run seed` to import the starter content."
          action={<Button href={`${base}/new`}>Add {m.singular}</Button>}
        />
      </>
    );
  }

  if (entity === "skill") {
    const groups = new Map<string, AdminRow[]>();
    for (const r of rows)
      groups.set(s(r.category), [...(groups.get(s(r.category)) ?? []), r]);
    return (
      <>
        {header}
        <SavedBanner code={saved} />
        <div className="space-y-10">
          {[...groups].map(([category, list]) => (
            <section key={category} aria-label={category}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-medium">{category}</h2>
                <form action={renameSkillCategory} className="flex items-center gap-2">
                  <input type="hidden" name="from" value={category} />
                  <label className="sr-only" htmlFor={`rename-${category}`}>
                    Rename {category}
                  </label>
                  <input
                    id={`rename-${category}`}
                    name="to"
                    defaultValue={category}
                    className="border-line bg-bg-2 h-9 w-40 rounded-md border px-2 text-sm"
                  />
                  <Button type="submit" size="sm" variant="secondary">
                    Rename
                  </Button>
                </form>
              </div>
              <ReorderList
                action={reorderEntity.bind(null, "skill")}
                label={`${category} skills`}
                items={list.map(toItem)}
              />
            </section>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      <SavedBanner code={saved} />
      <ReorderList
        action={reorderEntity.bind(null, entity)}
        label={m.title}
        items={rows.map(toItem)}
      />
    </>
  );
}

export async function EntityEditor({ entity, id }: { entity: ListKey; id?: string }) {
  const m = meta[entity];
  const cfg = registry[entity];
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title={m.title} />
        <DbRequired />
      </>
    );

  const row = id ? await adminGet(entity, id) : null;
  if (id && !row) notFound();

  let datalists: Record<string, string[]> | undefined;
  if (entity === "skill") {
    const all = await adminList("skill");
    datalists = { categories: [...new Set(all.map((r) => s(r.category)))] };
  }

  const mediaLookup =
    row && entity === "project"
      ? await pickerAssets([
          row.heroMedia as string | undefined,
          ...((row.gallery as string[]) ?? []),
        ])
      : row && entity === "education"
        ? await pickerAssets([row.logo as string | undefined])
        : row && entity === "certificate"
          ? await pickerAssets([row.image as string | undefined])
          : {};

  return (
    <>
      <PageHeader
        title={row ? `Edit ${m.singular}` : `New ${m.singular}`}
        description={row ? m.itemName(row) : undefined}
        action={
          row && (
            <DeleteButton
              kind={m.singular}
              itemName={m.itemName(row)}
              action={deleteEntity.bind(null, entity, row.id)}
            />
          )
        }
      />
      <EntityForm
        sections={sectionsByEntity[entity]}
        action={saveEntity.bind(null, entity, row?.id ?? null)}
        initial={row ? toFormValues(allFields(entity), row) : defaultsFor(entity)}
        datalists={datalists}
        mediaLookup={mediaLookup}
        submitLabel={row ? "Save changes" : `Create ${m.singular}`}
        cancelHref={cfg.listPath}
      />
    </>
  );
}

/** Sensible starting values for the "new" forms. */
function defaultsFor(entity: EntityKey): Record<string, string> {
  const base = toFormValues(allFields(entity), null);
  if (entity === "project") return { ...base, published: "on" };
  if (entity !== "settings") return { ...base, visible: "on" };
  return base;
}

export async function SettingsEditor() {
  if (!isDbConfigured())
    return (
      <>
        <PageHeader title="Site settings" />
        <DbRequired />
      </>
    );
  const stored = await adminSettings();
  // With an empty database, start from the seed values so the first save creates the settings document.
  const source = stored ?? (await import("@/seed")).loadSeed().settings;
  return (
    <>
      <PageHeader
        title="Site settings"
        description="Your name, hero text, bio, links and SEO. Changes appear on the public site immediately."
      />
      <EntityForm
        sections={sectionsByEntity.settings}
        action={saveSettings}
        mediaLookup={await pickerAssets([source.profileImage])}
        initial={toFormValues(
          allFields("settings"),
          source as unknown as Record<string, unknown>,
        )}
      />
    </>
  );
}
