import { connectDb } from "@/lib/db/connect";
import { isObjectId } from "@/lib/admin/form";
import type { ImageAsset } from "@/lib/media/urls";
import { MediaModel, type MediaDoc } from "@/models/media";
import type { Types } from "mongoose";
import type { Project } from "@/types/content";

type Lean = MediaDoc & { _id: Types.ObjectId };

export const toImageAsset = (d: Lean): ImageAsset => ({
  id: String(d._id),
  url: d.url,
  width: d.width ?? 0,
  height: d.height ?? 0,
  alt: d.alt,
  caption: d.caption ?? undefined,
  format: d.format ?? undefined,
});

/** Resolves media ids to public image data. Unknown ids are skipped (never throws for stale references). */
export async function resolveMedia(
  ids: (string | undefined)[],
): Promise<Map<string, ImageAsset>> {
  const valid = [...new Set(ids.filter(isObjectId))];
  if (valid.length === 0) return new Map();
  await connectDb();
  const docs = await MediaModel.find({ _id: { $in: valid } }).lean();
  return new Map(docs.map((d) => [String(d._id), toImageAsset(d)]));
}

/** Attaches resolved hero/gallery images to projects with one query for the whole list. */
export async function withImages(projects: Project[]): Promise<Project[]> {
  const ids = projects.flatMap((p) => [p.heroMedia, ...p.gallery]);
  const media = await resolveMedia(ids);
  return projects.map((p) => ({
    ...p,
    hero: p.heroMedia ? media.get(p.heroMedia) : undefined,
    images: p.gallery
      .map((id) => media.get(id))
      .filter((m): m is ImageAsset => Boolean(m)),
  }));
}
