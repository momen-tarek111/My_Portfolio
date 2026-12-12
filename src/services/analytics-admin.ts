import "server-only";
import { connectDb } from "@/lib/db/connect";
import { DailyModel, EventModel, PageViewModel, SessionModel } from "@/models/analytics";

export type CollectionStatus = {
  last24h: { sessions: number; pageViews: number; events: number };
  totals: { sessions: number; pageViews: number; events: number };
  lastPageViewAt?: string;
  rollups: { date: string; computedAt: string; visits: number; pageViews: number }[];
};

/** Is collection working? Cheap counts only; the full dashboard arrives in Phase 10. */
export async function collectionStatus(): Promise<CollectionStatus> {
  await connectDb();
  const since = new Date(Date.now() - 86_400_000);
  const [s24, p24, e24, sAll, pAll, eAll, last, daily] = await Promise.all([
    SessionModel.countDocuments({ firstSeen: { $gte: since } }),
    PageViewModel.countDocuments({ createdAt: { $gte: since } }),
    EventModel.countDocuments({ createdAt: { $gte: since } }),
    SessionModel.estimatedDocumentCount(),
    PageViewModel.estimatedDocumentCount(),
    EventModel.estimatedDocumentCount(),
    PageViewModel.findOne().sort({ createdAt: -1 }).select("createdAt").lean(),
    DailyModel.find().sort({ date: -1 }).limit(7).lean(),
  ]);
  return {
    last24h: { sessions: s24, pageViews: p24, events: e24 },
    totals: { sessions: sAll, pageViews: pAll, events: eAll },
    lastPageViewAt: last?.createdAt?.toISOString(),
    rollups: daily.map((d) => {
      const r = d.rollup as { visits?: number; pageViews?: number };
      return {
        date: d.date,
        computedAt: d.computedAt.toISOString(),
        visits: r.visits ?? 0,
        pageViews: r.pageViews ?? 0,
      };
    }),
  };
}
