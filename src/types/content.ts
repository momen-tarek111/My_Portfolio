import type { ImageAsset } from "@/lib/media/urls";

/** Plain, serializable content shapes the UI consumes. Mongoose documents never leave src/lib/db. */

export type Project = {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  overview?: string;
  problem?: string;
  solution?: string;
  role?: string;
  architecture?: string;
  features: string[];
  challenges: string[];
  technicalDecisions: string[];
  outcome?: string;
  techStack: string[];
  category: string;
  startDate?: string; // ISO date
  endDate?: string;
  heroMedia?: string; // media id
  gallery: string[]; // media ids, in display order
  hero?: ImageAsset; // resolved from heroMedia (public reads only)
  images: ImageAsset[]; // resolved from gallery
  demoVideoUrl?: string;
  liveUrl?: string;
  githubUrl?: string;
  featured: boolean;
  published: boolean;
  order: number;
};

export type Experience = {
  id: string;
  company: string;
  role: string;
  startDate: string; // ISO date
  endDate?: string;
  current: boolean;
  summary?: string;
  bullets: string[];
  technologies: string[];
  visible: boolean;
  order: number;
};

export type Skill = {
  id: string;
  category: string;
  name: string;
  icon?: string;
  levelLabel?: string; // never a percentage unless explicitly supplied
  visible: boolean;
  order: number;
};
export type SkillGroup = { category: string; skills: Skill[] };

export type Education = {
  id: string;
  school: string;
  degree: string;
  startYear: number;
  endYear: number;
  grade?: string;
  logo?: string; // media id
  logoAsset?: ImageAsset; // resolved on public reads
  visible: boolean;
  order: number;
};

export type Certificate = {
  id: string;
  title: string;
  issuer: string;
  issuedAt?: string;
  verifyUrl?: string;
  image?: string; // media id
  imageAsset?: ImageAsset; // resolved on public reads
  credentialId?: string;
  description?: string;
  skills: string[];
  visible: boolean;
  order: number;
};

export type SiteSettings = {
  name: string;
  fullName: string;
  primaryTitle: string;
  secondaryTitle?: string;
  positioning: string; // hero text
  email: string;
  phone?: string;
  location: string;
  githubUrl?: string;
  linkedinUrl?: string;
  whatsappUrl?: string;
  shortBio: string;
  longBio?: string;
  objective?: string;
  focus: string[];
  spokenLanguages: { name: string; level: string }[];
  softSkills: string[];
  community: { role: string; org: string }[];
  seoTitle?: string;
  seoDescription?: string;
  ogImage?: string; // media id
  profileImage?: string; // media id of the portrait
  favicon?: string;
  currentStatus?: string; // Phase 12
  currentStatusLabel?: string;
  currentStatusUpdatedAt?: string;
  resumeUrl?: string;
};
