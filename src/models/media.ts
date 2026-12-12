import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

const mediaSchema = new Schema(
  {
    publicId: { type: String, required: true, unique: true },
    url: { type: String, required: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    format: String,
    bytes: { type: Number, default: 0 },
    filename: { type: String, required: true },
    alt: { type: String, required: true, trim: true, maxlength: 300 },
    caption: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, collection: "media" },
);
mediaSchema.index({ createdAt: -1 });

export type MediaDoc = InferSchemaType<typeof mediaSchema>;
export const MediaModel: Model<MediaDoc> =
  (models.Media as Model<MediaDoc>) || model<MediaDoc>("Media", mediaSchema);
