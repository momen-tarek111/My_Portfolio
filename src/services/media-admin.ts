import "server-only";
import { connectDb } from "@/lib/db/connect";
import { isObjectId } from "@/lib/admin/form";
import { escapeRegex } from "@/lib/media/sniff";
import { thumbUrl } from "@/lib/media/urls";
import { CertificateModel } from "@/models/certificate";
import { EducationModel } from "@/models/education";
import { MediaModel } from "@/models/media";
import { ProjectModel } from "@/models/project";
import { ResumeModel } from "@/models/resume-version";
import { SiteSettingsModel } from "@/models/site-settings";

export type Usage = { label: string; href: string };
export type LibraryAsset = {
  id: string;
  url: string;
  thumb: string;
  width: number;
  height: number;
  alt: string;
  caption?: string;
  filename: string;
  bytes: number;
  format?: string;
  createdAt?: string;
  usage: Usage[];
};
export type PickerAsset = { id: string; thumb: string; alt: string; filename: string };

/** Everything that currently points at each media id: projects (hero/gallery) and the social share image. */
export async function usageMap(): Promise<Map<string, Usage[]>> {
  await connectDb();
  const [projects, settings, edu, certs] = await Promise.all([
    ProjectModel.find({
      $or: [{ heroMedia: { $exists: true } }, { "gallery.0": { $exists: true } }],
    })
      .select("title heroMedia gallery")
      .lean(),
    SiteSettingsModel.findOne({ key: "main" }).select("ogImage profileImage").lean(),
    EducationModel.find({ logo: { $exists: true } }).select("school logo").lean(),
    CertificateModel.find({ image: { $exists: true } }).select("title image").lean(),
  ]);
  const map = new Map<string, Usage[]>();
  const add = (id: string | null | undefined, u: Usage) =>
    id && map.set(id, [...(map.get(id) ?? []), u]);
  for (const p of projects) {
    const href = `/admin/projects/${p._id}`;
    add(p.heroMedia, { label: `${p.title} (hero image)`, href });
    for (const g of new Set(p.gallery)) add(g, { label: `${p.title} (gallery)`, href });
  }
  for (const e of edu)
    add(e.logo, { label: `${e.school} (education logo)`, href: `/admin/education/${e._id}` });
  for (const c of certs)
    add(c.image, { label: `${c.title} (certificate image)`, href: `/admin/certificates/${c._id}` });
  add(settings?.profileImage, {
    label: "Site settings (profile photo)",
    href: "/admin/settings",
  });
  add(settings?.ogImage, {
    label: "Site settings (social share image)",
    href: "/admin/settings",
  });
  return map;
}

export async function listLibrary(q = "", limit = 120): Promise<LibraryAsset[]> {
  await connectDb();
  const term = q.trim().slice(0, 80);
  const filter = term
    ? {
        $or: ["filename", "alt", "caption"].map((f) => ({
          [f]: { $regex: escapeRegex(term), $options: "i" },
        })),
      }
    : {};
  const [docs, usage] = await Promise.all([
    MediaModel.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
    usageMap(),
  ]);
  return docs.map((d) => ({
    id: String(d._id),
    url: d.url,
    thumb: thumbUrl(d.url),
    width: d.width ?? 0,
    height: d.height ?? 0,
    alt: d.alt,
    caption: d.caption ?? undefined,
    filename: d.filename,
    bytes: d.bytes ?? 0,
    format: d.format ?? undefined,
    createdAt: (d as { createdAt?: Date }).createdAt?.toISOString(),
    usage: usage.get(String(d._id)) ?? [],
  }));
}

export async function pickerAssets(
  ids: (string | undefined)[],
): Promise<Record<string, PickerAsset>> {
  const valid = [...new Set(ids.filter(isObjectId))];
  if (!valid.length) return {};
  await connectDb();
  const docs = await MediaModel.find({ _id: { $in: valid } }).lean();
  return Object.fromEntries(
    docs.map((d) => [
      String(d._id),
      {
        id: String(d._id),
        thumb: thumbUrl(d.url, 160),
        alt: d.alt,
        filename: d.filename,
      },
    ]),
  );
}

export async function missingMediaIds(ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  await connectDb();
  const found = new Set(
    (
      await MediaModel.find({ _id: { $in: ids } })
        .select("_id")
        .lean()
    ).map((d) => String(d._id)),
  );
  return ids.filter((id) => !found.has(id));
}

export type ResumeRow = {
  id: string;
  filename: string;
  size: number;
  current: boolean;
  createdAt?: string;
};
export async function listResumes(): Promise<ResumeRow[]> {
  await connectDb();
  const docs = await ResumeModel.find().select("-data").sort({ createdAt: -1 }).lean();
  return docs.map((d) => ({
    id: String(d._id),
    filename: d.filename,
    size: d.size,
    current: d.current,
    createdAt: (d as { createdAt?: Date }).createdAt?.toISOString(),
  }));
}
