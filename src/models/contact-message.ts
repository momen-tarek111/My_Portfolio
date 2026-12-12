import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";
import { MESSAGE_STATUSES } from "@/lib/validation/contact";

/** Contact submissions. Never exposed publicly: only the admin inbox reads them. */
const contactMessageSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, maxlength: 254 },
    subject: { type: String, required: true, maxlength: 150 },
    message: { type: String, required: true, maxlength: 5000 },
    status: { type: String, enum: MESSAGE_STATUSES, default: "new" },
    readAt: Date,
    flags: { type: [String], default: [] }, // why a submission was auto-archived
    fingerprint: { type: String, required: true }, // sha256(email + message), to ignore double submits
    ipHash: String, // salted hash, never the raw address
    emailStatus: {
      type: String,
      enum: ["pending", "sent", "failed", "skipped"],
      default: "pending",
    },
    emailDetail: String,
  },
  { timestamps: true, collection: "contactMessages" },
);
contactMessageSchema.index({ status: 1, createdAt: -1 });
contactMessageSchema.index({ fingerprint: 1, createdAt: -1 });
contactMessageSchema.index({ createdAt: -1 });

export type ContactMessageDoc = InferSchemaType<typeof contactMessageSchema>;
export const ContactMessageModel: Model<ContactMessageDoc> =
  (models.ContactMessage as Model<ContactMessageDoc>) ||
  model<ContactMessageDoc>("ContactMessage", contactMessageSchema);
