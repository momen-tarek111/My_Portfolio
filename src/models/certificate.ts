import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

const certificateSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    issuer: { type: String, required: true, trim: true },
    issuedAt: Date,
    verifyUrl: String,
    image: String,
    credentialId: String,
    description: String,
    skills: { type: [String], default: [] },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "certificates" },
);

certificateSchema.index({ title: 1, issuer: 1 }, { unique: true });
certificateSchema.index({ visible: 1, order: 1 });

export type CertificateDoc = InferSchemaType<typeof certificateSchema>;
export const CertificateModel: Model<CertificateDoc> =
  (models.Certificate as Model<CertificateDoc>) ||
  model<CertificateDoc>("Certificate", certificateSchema);
