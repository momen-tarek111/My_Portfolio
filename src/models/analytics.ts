import { type InferSchemaType, type Model, Schema, model, models } from "mongoose";

/**
 * Raw analytics collections. Nothing here is personal data: no IPs, no user-agent strings, no query strings,
 * no search terms. `expireAt` drives automatic deletion (TTL), so the retention window is configurable without re-indexing.
 */
const common = {
  source: String,
  refHost: String,
  device: String,
  browser: String,
  os: String,
};

const pageViewSchema = new Schema(
  {
    pvid: { type: String, required: true, unique: true },
    sid: { type: String, required: true },
    vid: { type: String, required: true },
    path: { type: String, required: true },
    ...common,
    durationMs: { type: Number, default: 0 }, // active time on the page (tab visible)
    createdAt: { type: Date, required: true },
    expireAt: { type: Date, required: true },
  },
  { collection: "pageViews" },
);
pageViewSchema.index({ createdAt: 1 });
pageViewSchema.index({ sid: 1 });
pageViewSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

const sessionSchema = new Schema(
  {
    sid: { type: String, required: true, unique: true },
    vid: { type: String, required: true },
    firstSeen: { type: Date, required: true },
    lastSeen: { type: Date, required: true },
    pageViews: { type: Number, default: 0 },
    events: { type: Number, default: 0 },
    entryPath: String,
    lastPath: String,
    returning: { type: Boolean, default: false },
    ...common,
    expireAt: { type: Date, required: true },
  },
  { collection: "visitorSessions" },
);
sessionSchema.index({ firstSeen: 1 });
sessionSchema.index({ vid: 1, firstSeen: 1 });
sessionSchema.index({ lastSeen: 1 });
sessionSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

const eventSchema = new Schema(
  {
    name: { type: String, required: true },
    sid: String,
    vid: String,
    path: String,
    project: String,
    host: String,
    createdAt: { type: Date, required: true },
    expireAt: { type: Date, required: true },
  },
  { collection: "analyticsEvents" },
);
eventSchema.index({ createdAt: 1 });
eventSchema.index({ name: 1, createdAt: 1 });
eventSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

/** One summary per UTC day. Kept indefinitely: it is what survives after the raw data expires. */
const dailySchema = new Schema(
  {
    date: { type: String, required: true, unique: true },
    computedAt: { type: Date, required: true },
    rollup: { type: Schema.Types.Mixed, required: true },
  },
  { collection: "analyticsDaily", minimize: false },
);

export type PageViewDoc = InferSchemaType<typeof pageViewSchema>;
export type SessionDoc = InferSchemaType<typeof sessionSchema>;
export type EventDoc = InferSchemaType<typeof eventSchema>;
export const PageViewModel: Model<PageViewDoc> =
  (models.PageView as Model<PageViewDoc>) ||
  model<PageViewDoc>("PageView", pageViewSchema);
export const SessionModel: Model<SessionDoc> =
  (models.VisitorSession as Model<SessionDoc>) ||
  model<SessionDoc>("VisitorSession", sessionSchema);
export const EventModel: Model<EventDoc> =
  (models.AnalyticsEvent as Model<EventDoc>) ||
  model<EventDoc>("AnalyticsEvent", eventSchema);
export const DailyModel =
  (models.AnalyticsDaily as Model<{ date: string; computedAt: Date; rollup: unknown }>) ||
  model("AnalyticsDaily", dailySchema);
