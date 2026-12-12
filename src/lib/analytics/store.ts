import { connectDb } from "@/lib/db/connect";
import { EventModel, PageViewModel, SessionModel } from "@/models/analytics";
import type { AnalyticsStore } from "./process";

/** MongoDB implementation of the store the request handler talks to. Thin on purpose: all decisions live in process.ts. */
export const mongoStore: AnalyticsStore = {
  async upsertSession({
    sid,
    vid,
    now,
    path,
    source,
    refHost,
    device,
    browser,
    os,
    expireAt,
  }) {
    await connectDb();
    const doc = await SessionModel.findOneAndUpdate(
      { sid },
      {
        $setOnInsert: {
          vid,
          firstSeen: now,
          entryPath: path,
          source,
          refHost: refHost ?? undefined,
          device,
          browser,
          os,
          returning: false,
          events: 0,
        },
        $set: { lastPath: path },
        $max: { lastSeen: now, expireAt }, // never move backwards if beacons arrive out of order
        $inc: { pageViews: 1 },
      },
      { upsert: true, returnDocument: "after" },
    ).lean();
    const pageViews = doc?.pageViews ?? 1;
    if (pageViews === 1 && (await SessionModel.exists({ vid, sid: { $ne: sid } }))) {
      await SessionModel.updateOne({ sid }, { $set: { returning: true } }); // the visitor has had an earlier session
    }
    return { pageViews };
  },

  async insertPageView({
    pvid,
    sid,
    vid,
    path,
    source,
    refHost,
    device,
    browser,
    os,
    now,
    expireAt,
  }) {
    await connectDb();
    const res = await PageViewModel.updateOne(
      { pvid },
      {
        $setOnInsert: {
          sid,
          vid,
          path,
          source,
          refHost: refHost ?? undefined,
          device,
          browser,
          os,
          durationMs: 0,
          createdAt: now,
          expireAt,
        },
      },
      { upsert: true },
    );
    return res.upsertedCount === 1; // false = duplicate (already counted)
  },

  async applyLeave({ pvid, sid, durationMs, now }) {
    await connectDb();
    // Matching on both ids means one visitor can't change another's numbers. $max makes repeated beacons harmless.
    await PageViewModel.updateOne({ pvid, sid }, { $max: { durationMs } });
    await SessionModel.updateOne({ sid }, { $max: { lastSeen: now } });
  },

  async touchSession({ sid, now }) {
    await connectDb();
    const doc = await SessionModel.findOneAndUpdate(
      { sid },
      { $inc: { events: 1 }, $max: { lastSeen: now } },
      { returnDocument: "after" },
    ).lean();
    return doc ? { events: doc.events } : null;
  },

  async insertEvent({ name, sid, vid, path, project, host, now, expireAt }) {
    await connectDb();
    await EventModel.create({
      name,
      sid,
      vid,
      path,
      project,
      host,
      createdAt: now,
      expireAt,
    });
  },
};
