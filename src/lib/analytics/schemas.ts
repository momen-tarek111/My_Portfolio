import { z } from "zod";

export const ID = /^[A-Za-z0-9-]{8,64}$/;
const id = z.string().regex(ID, "bad id");

export {
  CLIENT_EVENTS,
  SERVER_EVENTS,
  isClientEvent,
  type ClientEventName,
  type EventName,
} from "./events";
import { isClientEvent } from "./events";

export const MAX_DURATION_MS = 4 * 60 * 60 * 1000;

export const enterSchema = z.object({
  kind: z.literal("enter"),
  pvid: id,
  sid: id,
  vid: id,
  path: z.string().max(200),
  referrer: z.string().max(2000).optional(),
  touch: z.boolean().optional(),
});
export const leaveSchema = z.object({
  kind: z.literal("leave"),
  pvid: id,
  sid: id,
  durationMs: z
    .number()
    .finite()
    .transform((n) => Math.min(MAX_DURATION_MS, Math.max(0, Math.round(n)))),
});
export const pageviewSchema = z.discriminatedUnion("kind", [enterSchema, leaveSchema]);

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
export const eventSchema = z.object({
  name: z.string().refine(isClientEvent, "unknown event"),
  sid: id,
  vid: id,
  path: z.string().max(200).optional(),
  project: slug.optional(),
  host: z
    .string()
    .max(100)
    .regex(/^[a-z0-9.-]+$/)
    .optional(),
});
export type PageviewPayload = z.infer<typeof pageviewSchema>;
export type EventPayload = z.infer<typeof eventSchema>;
