import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";
import { NOTIFICATION_TYPES } from "@/lib/validation/subscriber";

/**
 * One row per (publication, subscriber). The unique index is what prevents duplicate notifications:
 * a row is inserted ("pending") before the email is sent. Holds no email address.
 */
const notificationLogSchema = new Schema(
  {
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    entityId: { type: String, required: true },
    entityLabel: { type: String, maxlength: 200 },
    subscriberId: { type: Schema.Types.ObjectId, required: true },
    status: {
      type: String,
      enum: ["pending", "sent", "failed", "skipped"],
      default: "pending",
    },
    providerMessageId: String,
    sentAt: Date,
    error: { type: String, maxlength: 300 },
  },
  { timestamps: true, collection: "notificationLogs" },
);
notificationLogSchema.index({ type: 1, entityId: 1, subscriberId: 1 }, { unique: true });
notificationLogSchema.index({ createdAt: -1 });

export type NotificationLogDoc = InferSchemaType<typeof notificationLogSchema>;
export const NotificationLogModel: Model<NotificationLogDoc> =
  (models.NotificationLog as Model<NotificationLogDoc>) ||
  model<NotificationLogDoc>("NotificationLog", notificationLogSchema);
