import "server-only";
import type { Model } from "mongoose";
import type { ZodType } from "zod";
import {
  toCertificate,
  toEducation,
  toExperience,
  toProject,
  toSkill,
} from "@/lib/db/mappers";
import {
  certificateInput,
  educationInput,
  experienceInput,
  projectInput,
  skillInput,
} from "@/lib/validation/content";
import { CertificateModel } from "@/models/certificate";
import { EducationModel } from "@/models/education";
import { ExperienceModel } from "@/models/experience";
import { ProjectModel } from "@/models/project";
import { SkillModel } from "@/models/skill";
import { type EntityKey, NOTIFY_FIELD, allFields } from "./fields";

export type ListKey = Exclude<EntityKey, "settings">;

export type EntityConfig = {
  key: ListKey;
  label: string; // singular, for messages
  listPath: string;
  // The models are typed per-schema; the registry only needs the shared query surface.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: Model<any>;
  schema: ZodType<Record<string, unknown>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  toDto: (doc: any) => Record<string, unknown>;
  dateKeys: string[];
  managed: string[];
  autoSlug?: boolean;
  uniqueField: string;
  uniqueMessage: string;
  sort: Record<string, 1 | -1>;
};

const toDoc =
  (dateKeys: string[]) =>
  (data: Record<string, unknown>): Record<string, unknown> => {
    const out = { ...data };
    for (const k of dateKeys)
      if (typeof out[k] === "string") out[k] = new Date(out[k] as string);
    return out;
  };
export const dateConverter = toDoc;

const make = (c: Omit<EntityConfig, "managed">): EntityConfig => ({
  ...c,
  managed: allFields(c.key)
    .map((f) => f.name)
    .filter((n) => n !== NOTIFY_FIELD), // form-only, never stored
});

export const registry: Record<ListKey, EntityConfig> = {
  project: make({
    key: "project",
    label: "project",
    listPath: "/admin/projects",
    model: ProjectModel,
    schema: projectInput as unknown as ZodType<Record<string, unknown>>,
    toDto: toProject,
    dateKeys: ["startDate", "endDate"],
    autoSlug: true,
    uniqueField: "slug",
    uniqueMessage: "That slug is already used by another project.",
    sort: { order: 1, title: 1 },
  }),
  experience: make({
    key: "experience",
    label: "role",
    listPath: "/admin/experience",
    model: ExperienceModel,
    schema: experienceInput as unknown as ZodType<Record<string, unknown>>,
    toDto: toExperience,
    dateKeys: ["startDate", "endDate"],
    uniqueField: "role",
    uniqueMessage: "You already have this role at this company with the same start date.",
    sort: { order: 1, startDate: -1 },
  }),
  skill: make({
    key: "skill",
    label: "skill",
    listPath: "/admin/skills",
    model: SkillModel,
    schema: skillInput as unknown as ZodType<Record<string, unknown>>,
    toDto: toSkill,
    dateKeys: [],
    uniqueField: "name",
    uniqueMessage: "That skill already exists in this category.",
    sort: { order: 1 },
  }),
  education: make({
    key: "education",
    label: "education entry",
    listPath: "/admin/education",
    model: EducationModel,
    schema: educationInput as unknown as ZodType<Record<string, unknown>>,
    toDto: toEducation,
    dateKeys: [],
    uniqueField: "degree",
    uniqueMessage: "You already have this degree at this school.",
    sort: { order: 1 },
  }),
  certificate: make({
    key: "certificate",
    label: "certificate",
    listPath: "/admin/certificates",
    model: CertificateModel,
    schema: certificateInput as unknown as ZodType<Record<string, unknown>>,
    toDto: toCertificate,
    dateKeys: ["issuedAt"],
    uniqueField: "title",
    uniqueMessage: "You already have a certificate with this title from this issuer.",
    sort: { order: 1 },
  }),
};

export const isListKey = (k: unknown): k is ListKey =>
  typeof k === "string" && Object.hasOwn(registry, k);
