import { z } from "zod";
import { AVAILABILITY_STATUSES, MAX_LABEL, normalizeLabel } from "@/lib/availability";

/** Input schemas (no id/timestamps). Used by the seed script now and by admin forms/API in Phase 5. */
const text = z.string().trim();
const optText = (max = 5000) => text.max(max).optional();
/** http(s) only. zod's z.url() also accepts javascript:, data:, file: and other schemes, which must never become a link. */
const optUrl = z
  .url()
  .max(2048)
  .refine((v) => /^https?:\/\//i.test(v), "Use a full http:// or https:// link")
  .optional();
const isoDate = z.iso.date();
const list = (max = 60) => z.array(text.min(1).max(500)).max(max).default([]);

const mediaId = z
  .string()
  .regex(/^[a-f0-9]{24}$/i, "Pick an image from the media library");

export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

export const projectInput = z
  .object({
    slug: slugSchema.max(80),
    title: text.min(1).max(160),
    shortDescription: text.min(1).max(300),
    overview: optText(),
    problem: optText(),
    solution: optText(),
    role: optText(2000),
    architecture: optText(),
    features: list(),
    challenges: list(),
    technicalDecisions: list(),
    outcome: optText(),
    techStack: list(40),
    category: text.min(1).max(60),
    startDate: isoDate.optional(),
    endDate: isoDate.optional(),
    heroMedia: mediaId.optional(),
    gallery: z.array(mediaId).max(30).default([]),
    demoVideoUrl: optUrl,
    liveUrl: optUrl,
    githubUrl: optUrl,
    featured: z.boolean().default(false),
    published: z.boolean().default(true),
    order: z.number().int().default(0),
  })
  .refine((p) => !p.startDate || !p.endDate || p.endDate >= p.startDate, {
    message: "End date must not be before the start date",
    path: ["endDate"],
  });

export const experienceInput = z
  .object({
    company: text.min(1).max(120),
    role: text.min(1).max(120),
    startDate: isoDate,
    endDate: isoDate.optional(),
    current: z.boolean().default(false),
    summary: optText(1500),
    bullets: list(10),
    technologies: list(40),
    visible: z.boolean().default(true),
    order: z.number().int().default(0),
  })
  .refine((e) => e.current || !!e.endDate, {
    message: "Add an end date or mark the role as current",
    path: ["endDate"],
  })
  .refine((e) => !e.endDate || e.endDate >= e.startDate, {
    message: "End date must not be before the start date",
    path: ["endDate"],
  });

export const skillInput = z.object({
  category: text.min(1).max(60),
  name: text.min(1).max(60),
  icon: optText(500),
  levelLabel: optText(40),
  visible: z.boolean().default(true),
  order: z.number().int().default(0),
});

export const educationInput = z
  .object({
    school: text.min(1).max(160),
    degree: text.min(1).max(200),
    startYear: z.number().int().min(1950).max(2100),
    endYear: z.number().int().min(1950).max(2100),
    grade: optText(80),
    logo: mediaId.optional(),
    visible: z.boolean().default(true),
    order: z.number().int().default(0),
  })
  .refine((e) => e.endYear >= e.startYear, {
    message: "End year must not be before the start year",
    path: ["endYear"],
  });

export const certificateInput = z.object({
  title: text.min(1).max(200),
  issuer: text.min(1).max(160),
  issuedAt: isoDate.optional(),
  verifyUrl: optUrl,
  image: mediaId.optional(),
  credentialId: optText(120),
  description: optText(1000),
  skills: list(20),
  visible: z.boolean().default(true),
  order: z.number().int().default(0),
});

export const siteSettingsInput = z.object({
  name: text.min(1).max(80),
  fullName: text.min(1).max(120),
  primaryTitle: text.min(1).max(120),
  secondaryTitle: optText(200),
  positioning: text.min(1).max(500),
  email: z.email(),
  phone: optText(40),
  location: text.min(1).max(120),
  githubUrl: optUrl,
  linkedinUrl: optUrl,
  whatsappUrl: optUrl,
  shortBio: text.min(1).max(1000),
  longBio: optText(),
  objective: optText(1000),
  focus: list(20),
  spokenLanguages: z
    .array(z.object({ name: text.min(1), level: text.min(1) }))
    .default([]),
  softSkills: list(20),
  community: z.array(z.object({ role: text.min(1), org: text.min(1) })).default([]),
  seoTitle: optText(120),
  seoDescription: optText(300),
  ogImage: mediaId.optional(),
  profileImage: mediaId.optional(),
  favicon: optText(500),
  currentStatus: z.enum(AVAILABILITY_STATUSES).optional(),
  currentStatusLabel: z
    .string()
    .transform(normalizeLabel)
    .pipe(z.string().max(MAX_LABEL, `Keep the label under ${MAX_LABEL} characters`))
    .optional(),
  currentStatusUpdatedAt: z.iso.datetime().optional(),
  resumeUrl: optText(500),
});

export type ProjectInput = z.input<typeof projectInput>;
export type ExperienceInput = z.input<typeof experienceInput>;
export type SkillInput = z.input<typeof skillInput>;
export type EducationInput = z.input<typeof educationInput>;
export type CertificateInput = z.input<typeof certificateInput>;
export type SiteSettingsInput = z.input<typeof siteSettingsInput>;
