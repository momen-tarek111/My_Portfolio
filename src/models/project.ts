import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

const projectSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true },
    shortDescription: { type: String, required: true, trim: true },
    overview: String,
    problem: String,
    solution: String,
    role: String,
    architecture: String,
    features: { type: [String], default: [] },
    challenges: { type: [String], default: [] },
    technicalDecisions: { type: [String], default: [] },
    outcome: String,
    techStack: { type: [String], default: [] },
    category: { type: String, required: true, trim: true },
    startDate: Date,
    endDate: Date,
    heroMedia: String,
    gallery: { type: [String], default: [] },
    demoVideoUrl: String,
    liveUrl: String,
    githubUrl: String,
    featured: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "projects" },
);

projectSchema.index({ published: 1, order: 1 });
projectSchema.index({ published: 1, featured: 1, order: 1 });

export type ProjectDoc = InferSchemaType<typeof projectSchema>;
export const ProjectModel: Model<ProjectDoc> =
  (models.Project as Model<ProjectDoc>) || model<ProjectDoc>("Project", projectSchema);
