import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { loadSeed } from "@/seed";

/**
 * One rule for every read: if MONGODB_URI is set, the database is the source of truth and errors
 * surface (a misconfigured production deploy must fail loudly). If it is not set — fresh clone,
 * CI, design work — the validated seed data is served so the site still runs.
 */
export async function readContent<T>(
  fromDb: () => Promise<T>,
  fromSeed: (seed: ReturnType<typeof loadSeed>) => T,
): Promise<T> {
  if (!isDbConfigured()) return fromSeed(loadSeed());
  await connectDb();
  return fromDb();
}

export const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;
