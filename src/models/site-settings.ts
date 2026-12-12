import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

/** Singleton: exactly one document, keyed "main". */
const siteSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "main" },
    name: { type: String, required: true },
    fullName: { type: String, required: true },
    primaryTitle: { type: String, required: true },
    secondaryTitle: String,
    positioning: { type: String, required: true },
    email: { type: String, required: true },
    phone: String,
    location: { type: String, required: true },
    githubUrl: String,
    linkedinUrl: String,
    whatsappUrl: String,
    shortBio: { type: String, required: true },
    longBio: String,
    objective: String,
    focus: { type: [String], default: [] },
    spokenLanguages: { type: [{ _id: false, name: String, level: String }], default: [] },
    softSkills: { type: [String], default: [] },
    community: { type: [{ _id: false, role: String, org: String }], default: [] },
    seoTitle: String,
    seoDescription: String,
    ogImage: String,
    profileImage: String,
    favicon: String,
    currentStatus: String,
    currentStatusLabel: String,
    currentStatusUpdatedAt: Date,
    resumeUrl: String,
  },
  { timestamps: true, collection: "siteSettings" },
);

export type SiteSettingsDoc = InferSchemaType<typeof siteSettingsSchema>;
export const SiteSettingsModel: Model<SiteSettingsDoc> =
  (models.SiteSettings as Model<SiteSettingsDoc>) ||
  model<SiteSettingsDoc>("SiteSettings", siteSettingsSchema);
