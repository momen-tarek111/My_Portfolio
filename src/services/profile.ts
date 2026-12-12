import { connectDb, isDbConfigured } from "@/lib/db/connect";
import type { ImageAsset } from "@/lib/media/urls";
import { resolveMedia } from "./media";
import {
  toCertificate,
  toEducation,
  toExperience,
  toSiteSettings,
  toSkill,
} from "@/lib/db/mappers";
import { CertificateModel } from "@/models/certificate";
import { EducationModel } from "@/models/education";
import { ExperienceModel } from "@/models/experience";
import { SiteSettingsModel } from "@/models/site-settings";
import { SkillModel } from "@/models/skill";
import type {
  Certificate,
  Education,
  Experience,
  SiteSettings,
  Skill,
  SkillGroup,
} from "@/types/content";
import { byOrder, readContent } from "./source";

export async function getSiteSettings(): Promise<SiteSettings> {
  return readContent(
    async () => {
      const d = await SiteSettingsModel.findOne({ key: "main" }).lean();
      if (!d)
        throw new Error(
          "Site settings not found. Run `npm run seed` against this database.",
        );
      return toSiteSettings(d);
    },
    (s) => s.settings,
  );
}

export async function getExperience(): Promise<Experience[]> {
  return readContent(
    async () =>
      (
        await ExperienceModel.find({ visible: true })
          .sort({ order: 1, startDate: -1 })
          .lean()
      ).map(toExperience),
    (s) =>
      s.experience
        .map((e, i) => ({ id: `seed:exp-${i}`, ...e }))
        .filter((e) => e.visible)
        .sort(byOrder),
  );
}

export function groupSkills(skills: Skill[]): SkillGroup[] {
  const groups = new Map<string, Skill[]>();
  for (const s of [...skills].sort(byOrder))
    groups.set(s.category, [...(groups.get(s.category) ?? []), s]);
  return [...groups].map(([category, list]) => ({ category, skills: list }));
}

export async function getSkillGroups(): Promise<SkillGroup[]> {
  const skills = await readContent(
    async () =>
      (await SkillModel.find({ visible: true }).sort({ order: 1 }).lean()).map(toSkill),
    (s) =>
      s.skills.map((k, i) => ({ id: `seed:skill-${i}`, ...k })).filter((k) => k.visible),
  );
  return groupSkills(skills);
}

export async function getEducation(): Promise<Education[]> {
  return readContent(
    async () =>
      withEducationLogos(
        (await EducationModel.find({ visible: true }).sort({ order: 1 }).lean()).map(
          toEducation,
        ),
      ),
    (s) =>
      s.education
        .map((e, i) => ({ id: `seed:edu-${i}`, ...e }))
        .filter((e) => e.visible)
        .sort(byOrder),
  );
}

export async function getCertificates(): Promise<Certificate[]> {
  return readContent(
    async () =>
      withCertificateImages(
        (await CertificateModel.find({ visible: true }).sort({ order: 1 }).lean()).map(
          toCertificate,
        ),
      ),
    (s) =>
      s.certificates
        .map((c, i) => ({ id: `seed:cert-${i}`, ...c }))
        .filter((c) => c.visible)
        .sort(byOrder),
  );
}

/** The portrait chosen in Site settings, or undefined when none is set (or no database is configured). */
export async function getProfileImage(): Promise<ImageAsset | undefined> {
  if (!isDbConfigured()) return undefined;
  try {
    await connectDb();
    const d = await SiteSettingsModel.findOne({ key: "main" }).select("profileImage").lean();
    const id = d?.profileImage;
    if (!id) return undefined;
    return (await resolveMedia([id])).get(id);
  } catch (e) {
    console.error("[profile] could not load the profile photo:", e);
    return undefined;
  }
}

/** Attaches resolved school logos with one media query. */
async function withEducationLogos(items: Education[]): Promise<Education[]> {
  const media = await resolveMedia(items.map((e) => e.logo));
  return items.map((e) => ({ ...e, logoAsset: e.logo ? media.get(e.logo) : undefined }));
}

/** Attaches resolved certificate images with one media query. */
async function withCertificateImages(items: Certificate[]): Promise<Certificate[]> {
  const media = await resolveMedia(items.map((c) => c.image));
  return items.map((c) => ({ ...c, imageAsset: c.image ? media.get(c.image) : undefined }));
}
