"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { siteSettingsInput } from "@/lib/validation/content";
import { SiteSettingsModel } from "@/models/site-settings";
import { SkillModel } from "@/models/skill";
import { NOTIFY_FIELD, allFields } from "./fields";
import {
  type ActionState,
  buildUpdate,
  fieldErrors,
  isObjectId,
  orderAssignments,
  parseFields,
  rawValues,
  slugify,
} from "./form";
import { dateConverter, isListKey, registry } from "./registry";
import { missingMediaIds } from "@/services/media-admin";
import { type Publication, notifyAboutPublication } from "@/services/subscribers";

const NO_DB =
  "The database isn't configured. Set MONGODB_URI and run `npm run seed` first.";
const SAVE_FAILED = "Couldn't save your changes. Check the connection and try again.";

/** Every mutation re-renders the public site: settings feed the footer and every page. */
function refreshPublicSite() {
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}

const isDuplicateKey = (e: unknown) =>
  typeof e === "object" && e !== null && (e as { code?: number }).code === 11000;

const updateDoc = (
  set: Record<string, unknown>,
  unset: Record<string, 1>,
  extra: Record<string, unknown> = {},
) => ({
  ...(Object.keys(set).length ? { $set: set } : {}),
  ...(Object.keys(unset).length ? { $unset: unset } : {}),
  ...extra,
});

/** Create (id = null) or update one list item. Bound as saveEntity.bind(null, key, id) by the page. */
export async function saveEntity(
  key: string,
  id: string | null,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireAdmin();
  if (!isListKey(key)) return { message: "Unknown content type." };
  if (!isDbConfigured()) return { message: NO_DB };
  if (id !== null && !isObjectId(id)) return { message: "Invalid item." };

  const cfg = registry[key];
  const fields = allFields(key);
  const values = rawValues(fields, fd);
  const raw = parseFields(fields, fd);
  if (cfg.autoSlug && !raw.slug && typeof raw.title === "string")
    raw.slug = slugify(raw.title);

  const parsed = cfg.schema.safeParse(raw);
  if (!parsed.success)
    return {
      errors: fieldErrors(parsed.error),
      values,
      message: "Fix the highlighted fields.",
    };
  const doc = dateConverter(cfg.dateKeys)(parsed.data);

  if (key === "project") {
    const ids = [
      parsed.data.heroMedia as string | undefined,
      ...((parsed.data.gallery as string[]) ?? []),
    ].filter((x): x is string => Boolean(x));
    const gone = await missingMediaIds(ids).catch(() => []);
    if (gone.length)
      return {
        errors: {
          gallery: "One of the selected images was deleted. Remove it and pick again.",
        },
        values,
        message: "Fix the highlighted fields.",
      };
  }

  if (key === "education" || key === "certificate") {
    const field = key === "education" ? "logo" : "image";
    const mid = parsed.data[field] as string | undefined;
    if (mid && (await missingMediaIds([mid]).catch(() => [])).length)
      return {
        errors: { [field]: "That image was deleted. Pick another one." },
        values,
        message: "Fix the highlighted fields.",
      };
  }

  let savedId = id;
  try {
    await connectDb();
    if (id) {
      const { set, unset } = buildUpdate(doc, cfg.managed);
      const res = await cfg.model.updateOne({ _id: id }, updateDoc(set, unset));
      if (res.matchedCount === 0)
        return { message: `That ${cfg.label} no longer exists.`, values };
    } else {
      const last = await cfg.model.findOne().sort({ order: -1 }).select("order").lean();
      const created = await cfg.model.create({ ...doc, order: (last?.order ?? 0) + 1 });
      savedId = String(created._id);
    }
  } catch (e) {
    if (isDuplicateKey(e))
      return {
        errors: { [cfg.uniqueField]: cfg.uniqueMessage },
        values,
        message: "Fix the highlighted fields.",
      };
    console.error("[admin] save failed:", key, e);
    return { message: SAVE_FAILED, values };
  }

  refreshPublicSite();

  // "Notify subscribers" (spec 30): off unless ticked, only for public items, sent after the response.
  // Each subscriber is emailed at most once per item, so saving again can't duplicate it.
  const wantsNotify = fd.get(NOTIFY_FIELD) === "on";
  const publication =
    wantsNotify && savedId ? toPublication(key, savedId, parsed.data) : null;
  if (publication) after(async () => void (await notifyAboutPublication(publication)));
  if (!id) redirect(`${cfg.listPath}?saved=created`);
  return {
    ok: true,
    message: publication
      ? "Saved. Confirmed subscribers are being emailed."
      : wantsNotify
        ? "Saved. Subscribers were not emailed because this item isn't public."
        : "Saved. The public site is updated.",
    values: { ...values, [NOTIFY_FIELD]: "" }, // never stays ticked for the next save
  };
}

/** Publication details for the email, or null when the item isn't public (or isn't a notifiable type). */
function toPublication(
  key: string,
  entityId: string,
  data: Record<string, unknown>,
): Publication | null {
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  if (key === "project" && data.published === true)
    return {
      type: "project",
      entityId,
      title: String(data.title),
      slug: String(data.slug),
      summary: str(data.shortDescription),
      category: str(data.category),
    };
  if (key === "experience" && data.visible === true)
    return {
      type: "experience",
      entityId,
      title: String(data.role),
      company: String(data.company),
      summary: str(data.summary),
    };
  return null;
}

export async function saveSettings(
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireAdmin();
  if (!isDbConfigured()) return { message: NO_DB };

  const fields = allFields("settings");
  const values = rawValues(fields, fd);
  const parsed = siteSettingsInput.safeParse(parseFields(fields, fd));
  if (!parsed.success)
    return {
      errors: fieldErrors(parsed.error),
      values,
      message: "Fix the highlighted fields.",
    };

  try {
    await connectDb();
    const { set, unset } = buildUpdate(
      parsed.data,
      fields.map((f) => f.name),
    );
    // Fields the form doesn't manage (resume, availability, media) are left untouched.
    await SiteSettingsModel.updateOne(
      { key: "main" },
      updateDoc(set, unset, { $setOnInsert: { key: "main" } }),
      { upsert: true },
    );
  } catch (e) {
    console.error("[admin] settings save failed:", e);
    return { message: SAVE_FAILED, values };
  }
  refreshPublicSite();
  return { ok: true, message: "Saved. The public site is updated.", values };
}

export async function deleteEntity(key: string, id: string): Promise<void> {
  await requireAdmin();
  if (!isListKey(key) || !isObjectId(id) || !isDbConfigured()) redirect("/admin");
  const cfg = registry[key];
  try {
    await connectDb();
    await cfg.model.deleteOne({ _id: id });
  } catch (e) {
    console.error("[admin] delete failed:", key, e);
    redirect(`${cfg.listPath}?saved=error`);
  }
  refreshPublicSite();
  redirect(`${cfg.listPath}?saved=deleted`);
}

/** Persists a drag-and-drop / button reorder. `ids` is the new order of the items shown in one list. */
export async function reorderEntity(
  key: string,
  ids: string[],
): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!isListKey(key) || !Array.isArray(ids) || ids.length === 0 || ids.length > 500)
    return { ok: false, message: "Invalid request." };
  if (!ids.every(isObjectId) || new Set(ids).size !== ids.length)
    return { ok: false, message: "Invalid request." };
  if (!isDbConfigured()) return { ok: false, message: NO_DB };

  const cfg = registry[key];
  try {
    await connectDb();
    const existing = await cfg.model
      .find({ _id: { $in: ids } })
      .select("order")
      .lean();
    const base = existing.length
      ? Math.min(...existing.map((d: { order?: number }) => d.order ?? 0))
      : 1;
    await cfg.model.bulkWrite(
      orderAssignments(ids, base).map(({ id, order }) => ({
        updateOne: { filter: { _id: id }, update: { $set: { order } } },
      })),
    );
  } catch (e) {
    console.error("[admin] reorder failed:", key, e);
    return { ok: false, message: "Couldn't save the new order." };
  }
  refreshPublicSite();
  return { ok: true };
}

const rename = z.object({
  from: z.string().trim().min(1).max(60),
  to: z.string().trim().min(1).max(60),
});

export async function renameSkillCategory(fd: FormData): Promise<void> {
  await requireAdmin();
  const parsed = rename.safeParse({ from: fd.get("from"), to: fd.get("to") });
  if (!parsed.success || !isDbConfigured()) redirect("/admin/skills?saved=error");
  const { from, to } = parsed.data;
  if (from !== to) {
    try {
      await connectDb();
      await SkillModel.updateMany({ category: from }, { $set: { category: to } });
    } catch (e) {
      console.error("[admin] rename category failed:", e);
      redirect(`/admin/skills?saved=${isDuplicateKey(e) ? "rename-conflict" : "error"}`);
    }
    refreshPublicSite();
  }
  redirect("/admin/skills?saved=renamed");
}
