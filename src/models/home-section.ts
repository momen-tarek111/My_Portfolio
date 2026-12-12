import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";
import { HOME_SECTION_KEYS } from "@/lib/home/sections";

/** One document per Home section. `content` is validated by zod on write and re-validated on read (see mergeSections). */
const homeSectionSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, enum: HOME_SECTION_KEYS },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    content: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, collection: "homeSections", minimize: false },
);

export type HomeSectionDoc = InferSchemaType<typeof homeSectionSchema>;
export const HomeSectionModel: Model<HomeSectionDoc> =
  (models.HomeSection as Model<HomeSectionDoc>) ||
  model<HomeSectionDoc>("HomeSection", homeSectionSchema);
