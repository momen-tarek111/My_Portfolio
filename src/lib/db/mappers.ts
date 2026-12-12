import type { Types } from "mongoose";
import type {
  Certificate,
  Education,
  Experience,
  Project,
  SiteSettings,
  Skill,
} from "@/types/content";
import type { CertificateDoc } from "@/models/certificate";
import type { EducationDoc } from "@/models/education";
import type { ExperienceDoc } from "@/models/experience";
import type { ProjectDoc } from "@/models/project";
import type { SiteSettingsDoc } from "@/models/site-settings";
import type { SkillDoc } from "@/models/skill";

type Lean<T> = T & { _id: Types.ObjectId };

const day = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : undefined);
const str = (v?: string | null) => v ?? undefined;
const arr = (v?: readonly string[] | null) => [...(v ?? [])];

export const toProject = (d: Lean<ProjectDoc>): Project => ({
  id: String(d._id),
  slug: d.slug,
  title: d.title,
  shortDescription: d.shortDescription,
  overview: str(d.overview),
  problem: str(d.problem),
  solution: str(d.solution),
  role: str(d.role),
  architecture: str(d.architecture),
  features: arr(d.features),
  challenges: arr(d.challenges),
  technicalDecisions: arr(d.technicalDecisions),
  outcome: str(d.outcome),
  techStack: arr(d.techStack),
  category: d.category,
  startDate: day(d.startDate),
  endDate: day(d.endDate),
  heroMedia: str(d.heroMedia),
  gallery: arr(d.gallery),
  images: [],
  demoVideoUrl: str(d.demoVideoUrl),
  liveUrl: str(d.liveUrl),
  githubUrl: str(d.githubUrl),
  featured: d.featured,
  published: d.published,
  order: d.order,
});

export const toExperience = (d: Lean<ExperienceDoc>): Experience => ({
  id: String(d._id),
  company: d.company,
  role: d.role,
  startDate: day(d.startDate)!,
  endDate: day(d.endDate),
  current: d.current,
  summary: str(d.summary),
  bullets: arr(d.bullets),
  technologies: arr(d.technologies),
  visible: d.visible,
  order: d.order,
});

export const toSkill = (d: Lean<SkillDoc>): Skill => ({
  id: String(d._id),
  category: d.category,
  name: d.name,
  icon: str(d.icon),
  levelLabel: str(d.levelLabel),
  visible: d.visible,
  order: d.order,
});

export const toEducation = (d: Lean<EducationDoc>): Education => ({
  id: String(d._id),
  school: d.school,
  degree: d.degree,
  startYear: d.startYear,
  endYear: d.endYear,
  grade: str(d.grade),
  logo: str(d.logo),
  visible: d.visible,
  order: d.order,
});

export const toCertificate = (d: Lean<CertificateDoc>): Certificate => ({
  id: String(d._id),
  title: d.title,
  issuer: d.issuer,
  issuedAt: day(d.issuedAt),
  verifyUrl: str(d.verifyUrl),
  image: str(d.image),
  credentialId: str(d.credentialId),
  description: str(d.description),
  skills: arr(d.skills),
  visible: d.visible,
  order: d.order,
});

export const toSiteSettings = (d: Lean<SiteSettingsDoc>): SiteSettings => ({
  name: d.name,
  fullName: d.fullName,
  primaryTitle: d.primaryTitle,
  secondaryTitle: str(d.secondaryTitle),
  positioning: d.positioning,
  email: d.email,
  phone: str(d.phone),
  location: d.location,
  githubUrl: str(d.githubUrl),
  linkedinUrl: str(d.linkedinUrl),
  whatsappUrl: str(d.whatsappUrl),
  shortBio: d.shortBio,
  longBio: str(d.longBio),
  objective: str(d.objective),
  focus: arr(d.focus),
  spokenLanguages: (d.spokenLanguages ?? []).map((l) => ({
    name: l.name ?? "",
    level: l.level ?? "",
  })),
  softSkills: arr(d.softSkills),
  community: (d.community ?? []).map((c) => ({ role: c.role ?? "", org: c.org ?? "" })),
  seoTitle: str(d.seoTitle),
  seoDescription: str(d.seoDescription),
  ogImage: str(d.ogImage),
  profileImage: str(d.profileImage),
  favicon: str(d.favicon),
  currentStatus: str(d.currentStatus),
  currentStatusLabel: str(d.currentStatusLabel),
  currentStatusUpdatedAt: d.currentStatusUpdatedAt?.toISOString(),
  resumeUrl: str(d.resumeUrl),
});
