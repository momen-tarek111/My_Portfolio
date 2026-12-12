import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

const educationSchema = new Schema(
  {
    school: { type: String, required: true, trim: true },
    degree: { type: String, required: true, trim: true },
    startYear: { type: Number, required: true },
    endYear: { type: Number, required: true },
    grade: String,
    logo: String,
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "education" },
);

educationSchema.index({ school: 1, degree: 1 }, { unique: true });
educationSchema.index({ visible: 1, order: 1 });

export type EducationDoc = InferSchemaType<typeof educationSchema>;
export const EducationModel: Model<EducationDoc> =
  (models.Education as Model<EducationDoc>) ||
  model<EducationDoc>("Education", educationSchema);
