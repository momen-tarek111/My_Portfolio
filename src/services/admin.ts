import "server-only";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { toSiteSettings } from "@/lib/db/mappers";
import { isObjectId } from "@/lib/admin/form";
import { type ListKey, registry } from "@/lib/admin/registry";
import { ContactMessageModel } from "@/models/contact-message";
import { ProjectModel } from "@/models/project";
import { SiteSettingsModel } from "@/models/site-settings";
import { SubscriberModel } from "@/models/subscriber";
import type { SiteSettings } from "@/types/content";

export type AdminRow = Record<string, unknown> & { id: string; updatedAt?: string };

const withMeta = (dto: Record<string, unknown>, doc: { updatedAt?: Date }): AdminRow =>
  ({ ...dto, updatedAt: doc.updatedAt?.toISOString() }) as AdminRow;

/** All rows including drafts and hidden items (the public services filter those out). */
export async function adminList(key: ListKey): Promise<AdminRow[]> {
  const cfg = registry[key];
  await connectDb();
  const docs = await cfg.model.find().sort(cfg.sort).lean();
  return docs.map((d) => withMeta(cfg.toDto(d), d));
}

export async function adminGet(key: ListKey, id: string): Promise<AdminRow | null> {
  if (!isObjectId(id)) return null;
  const cfg = registry[key];
  await connectDb();
  const d = await cfg.model.findById(id).lean();
  return d ? withMeta(cfg.toDto(d), d) : null;
}

export async function adminSettings(): Promise<SiteSettings | null> {
  await connectDb();
  const d = await SiteSettingsModel.findOne({ key: "main" }).lean();
  return d ? toSiteSettings(d) : null;
}

export async function adminOverview() {
  await connectDb();
  const [
    projects,
    published,
    experience,
    skills,
    education,
    certificates,
    recent,
    settings,
    unreadMessages,
    subscribers,
  ] = await Promise.all([
    registry.project.model.countDocuments(),
    ProjectModel.countDocuments({ published: true }),
    registry.experience.model.countDocuments(),
    registry.skill.model.countDocuments(),
    registry.education.model.countDocuments(),
    registry.certificate.model.countDocuments(),
    ProjectModel.find()
      .sort({ updatedAt: -1 })
      .limit(5)
      .select("title slug updatedAt published")
      .lean(),
    SiteSettingsModel.countDocuments({ key: "main" }),
    ContactMessageModel.countDocuments({ status: "new" }),
    SubscriberModel.countDocuments({ confirmed: true }),
  ]);
  return {
    counts: {
      projects,
      published,
      experience,
      skills,
      education,
      certificates,
      unreadMessages,
      subscribers,
    },
    hasSettings: settings > 0,
    recent: recent.map((p) => ({
      id: String(p._id),
      title: p.title,
      published: p.published,
      updatedAt: (p as { updatedAt?: Date }).updatedAt?.toISOString(),
    })),
  };
}

export { isDbConfigured };

/** Published projects for the Home "selected projects" picker. */
export async function adminProjectOptions(): Promise<
  { id: string; title: string; category: string }[]
> {
  await connectDb();
  const docs = await ProjectModel.find({ published: true })
    .sort({ order: 1, title: 1 })
    .select("title category")
    .lean();
  return docs.map((d) => ({ id: String(d._id), title: d.title, category: d.category }));
}
