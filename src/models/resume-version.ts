import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

/** Resume PDFs live in MongoDB (<= 4 MB each) so they are served by our own routes: no third-party PDF delivery
 *  restrictions, and "view" vs "download" stay separate URLs for analytics. */
const resumeSchema = new Schema(
  {
    filename: { type: String, required: true },
    size: { type: Number, required: true },
    sha256: { type: String, required: true },
    data: { type: Buffer, required: true },
    current: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "resumeVersions" },
);
// At most one current resume, enforced by the database.
resumeSchema.index(
  { current: 1 },
  { unique: true, partialFilterExpression: { current: true } },
);

export type ResumeDoc = InferSchemaType<typeof resumeSchema>;
export const ResumeModel: Model<ResumeDoc> =
  (models.ResumeVersion as Model<ResumeDoc>) ||
  model<ResumeDoc>("ResumeVersion", resumeSchema);
