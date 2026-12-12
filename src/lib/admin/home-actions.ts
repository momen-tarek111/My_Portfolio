"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { type ActionState, fieldErrors, parseFields, rawValues } from "@/lib/admin/form";
import { allFieldsOf } from "@/lib/home/helpers";
import {
  HOME_SECTION_KEYS,
  contentSchemas,
  defaultSections,
  homeFieldSections,
  isHomeSectionKey,
  sectionMeta,
} from "@/lib/home/sections";
import { HomeSectionModel } from "@/models/home-section";
import { ProjectModel } from "@/models/project";

const NO_DB = "The database isn't configured.";
const refresh = () => revalidatePath("/", "layout");

/** Saves one section's content. The key is whitelisted and the content is validated against that section's schema. */
export async function saveHomeSection(
  key: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireAdmin();
  if (!isHomeSectionKey(key)) return { message: "Unknown section." };
  if (!isDbConfigured()) return { message: NO_DB };

  const fields = allFieldsOf(homeFieldSections[key]);
  const values = rawValues(fields, fd);
  const parsed = contentSchemas[key].safeParse(parseFields(fields, fd));
  if (!parsed.success)
    return {
      errors: fieldErrors(parsed.error),
      values,
      message: "Fix the highlighted fields.",
    };

  try {
    await connectDb();
    if (key === "projects") {
      const { projectIds, mode } = parsed.data as unknown as {
        projectIds: string[];
        mode: string;
      };
      if (mode === "selected") {
        const found = await ProjectModel.countDocuments({
          _id: { $in: projectIds },
          published: true,
        });
        if (found !== projectIds.length) {
          return {
            errors: {
              projectIds:
                "One of the picked projects is unpublished or deleted. Remove it and pick again.",
            },
            values,
            message: "Fix the highlighted fields.",
          };
        }
      }
    }
    await HomeSectionModel.updateOne(
      { key },
      {
        $set: { content: parsed.data },
        $setOnInsert: {
          key,
          visible: defaultSections[key].visible,
          order: defaultSections[key].order,
        },
      },
      { upsert: true },
    );
  } catch (e) {
    console.error("[admin] home section save failed:", key, e);
    return {
      message: "Couldn't save your changes. Check the connection and try again.",
      values,
    };
  }
  refresh();
  return { ok: true, message: "Saved. The home page is updated.", values };
}

export async function setSectionVisible(
  key: string,
  visible: boolean,
): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!isHomeSectionKey(key) || typeof visible !== "boolean")
    return { ok: false, message: "Invalid request." };
  if (sectionMeta[key].lockedVisible)
    return {
      ok: false,
      message: "The hero holds the page's main heading and always stays visible.",
    };
  if (!isDbConfigured()) return { ok: false, message: NO_DB };
  try {
    await connectDb();
    await HomeSectionModel.updateOne(
      { key },
      {
        $set: { visible },
        $setOnInsert: {
          key,
          order: defaultSections[key].order,
          content: defaultSections[key].content,
        },
      },
      { upsert: true },
    );
  } catch (e) {
    console.error("[admin] home visibility failed:", key, e);
    return { ok: false, message: "Couldn't update the section." };
  }
  refresh();
  return { ok: true };
}

/** `keys` must be exactly the full set of section keys, in the new order. */
export async function reorderHomeSections(
  keys: string[],
): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  const valid =
    Array.isArray(keys) &&
    keys.length === HOME_SECTION_KEYS.length &&
    new Set(keys).size === keys.length &&
    keys.every(isHomeSectionKey);
  if (!valid) return { ok: false, message: "Invalid request." };
  if (!isDbConfigured()) return { ok: false, message: NO_DB };
  try {
    await connectDb();
    await HomeSectionModel.bulkWrite(
      keys.map((k, i) => {
        const key = k as (typeof HOME_SECTION_KEYS)[number];
        return {
          updateOne: {
            filter: { key },
            update: {
              $set: { order: i + 1 },
              $setOnInsert: {
                key,
                visible: defaultSections[key].visible,
                content: defaultSections[key].content,
              },
            },
            upsert: true,
          },
        };
      }),
    );
  } catch (e) {
    console.error("[admin] home reorder failed:", e);
    return { ok: false, message: "Couldn't save the new order." };
  }
  refresh();
  return { ok: true };
}
