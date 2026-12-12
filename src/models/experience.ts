import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

const experienceSchema = new Schema(
  {
    company: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: Date,
    current: { type: Boolean, default: false },
    summary: String,
    bullets: { type: [String], default: [] },
    technologies: { type: [String], default: [] },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "experience" },
);

experienceSchema.index({ company: 1, role: 1, startDate: 1 }, { unique: true });
experienceSchema.index({ visible: 1, order: 1 });

export type ExperienceDoc = InferSchemaType<typeof experienceSchema>;
export const ExperienceModel: Model<ExperienceDoc> =
  (models.Experience as Model<ExperienceDoc>) ||
  model<ExperienceDoc>("Experience", experienceSchema);
