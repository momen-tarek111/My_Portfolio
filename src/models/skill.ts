import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

const skillSchema = new Schema(
  {
    category: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    icon: String,
    levelLabel: String,
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "skills" },
);

skillSchema.index({ category: 1, name: 1 }, { unique: true });
skillSchema.index({ visible: 1, order: 1 });

export type SkillDoc = InferSchemaType<typeof skillSchema>;
export const SkillModel: Model<SkillDoc> =
  (models.Skill as Model<SkillDoc>) || model<SkillDoc>("Skill", skillSchema);
