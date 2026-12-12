import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

const loginAttemptSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { collection: "loginAttempts" },
);

loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL cleanup

export type LoginAttemptDoc = InferSchemaType<typeof loginAttemptSchema>;
export const LoginAttemptModel: Model<LoginAttemptDoc> =
  (models.LoginAttempt as Model<LoginAttemptDoc>) ||
  model<LoginAttemptDoc>("LoginAttempt", loginAttemptSchema);
