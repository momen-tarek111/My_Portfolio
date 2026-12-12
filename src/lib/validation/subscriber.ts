import { z } from "zod";
import { cleanText } from "./contact";

const EMAIL_MESSAGE = "Enter a valid email address, like name@example.com.";

/** One email address: control and zero-width characters stripped, trimmed, lower-cased (it is the unique key). */
export const subscriberInput = z.object({
  email: z
    .string({ error: EMAIL_MESSAGE })
    .transform((s) => cleanText(s).trim().toLowerCase())
    .pipe(z.email(EMAIL_MESSAGE).max(254, "That email address is too long.")),
});
export type SubscriberInput = z.infer<typeof subscriberInput>;

export const SUBSCRIBER_FILTERS = ["all", "confirmed", "unconfirmed"] as const;
export type SubscriberFilter = (typeof SUBSCRIBER_FILTERS)[number];
export const isSubscriberFilter = (v: unknown): v is SubscriberFilter =>
  typeof v === "string" && (SUBSCRIBER_FILTERS as readonly string[]).includes(v);

export const NOTIFICATION_TYPES = ["project", "experience"] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
