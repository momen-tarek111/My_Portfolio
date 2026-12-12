import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

/** Email subscribers (double opt-in). Tokens are stored only as SHA-256 hashes. Never exposed publicly. */
const subscriberSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      maxlength: 254,
    },
    confirmed: { type: Boolean, default: false },
    confirmationTokenHash: String,
    confirmationExpiresAt: Date,
    confirmationSentAt: Date,
    unsubscribeTokenHash: { type: String, required: true },
    subscribedAt: { type: Date, required: true },
    confirmedAt: Date,
    // Only set while unconfirmed: the TTL index below deletes never-confirmed sign-ups automatically.
    purgeAt: Date,
  },
  { timestamps: true, collection: "subscribers" },
);
subscriberSchema.index({ confirmationTokenHash: 1 }, { sparse: true });
subscriberSchema.index({ unsubscribeTokenHash: 1 });
subscriberSchema.index({ confirmed: 1, subscribedAt: -1 });
subscriberSchema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

export type SubscriberDoc = InferSchemaType<typeof subscriberSchema>;
export const SubscriberModel: Model<SubscriberDoc> =
  (models.Subscriber as Model<SubscriberDoc>) ||
  model<SubscriberDoc>("Subscriber", subscriberSchema);
