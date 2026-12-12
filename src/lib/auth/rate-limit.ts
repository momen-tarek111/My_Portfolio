import { createHash } from "node:crypto";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { LoginAttemptModel } from "@/models/login-attempt";

export type LimitResult = { allowed: boolean; retryAfterSec: number };

const memory = new Map<string, { count: number; resetAt: number }>();

export const rateLimitBackend = () => (isDbConfigured() ? "database" : "memory");

const bucketFor = (scope: string, id: string, windowMs: number, now: number) => {
  const bucket = Math.floor(now / windowMs);
  const hashed = createHash("sha256").update(id).digest("hex").slice(0, 24); // never store raw IPs
  return { key: `${scope}:${hashed}:${bucket}`, resetAt: (bucket + 1) * windowMs };
};

/**
 * Fixed-window counter. Counts the attempt first, so concurrent requests cannot slip past the limit.
 * Uses MongoDB when configured (shared across serverless instances), otherwise process memory.
 */
export async function hit(
  scope: string,
  id: string,
  limit: number,
  windowMs: number,
): Promise<LimitResult> {
  const now = Date.now();
  const { key, resetAt } = bucketFor(scope, id, windowMs, now);
  let count: number;

  if (isDbConfigured()) {
    await connectDb();
    const doc = await LoginAttemptModel.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(resetAt + windowMs) } },
      { upsert: true, returnDocument: "after" },
    ).lean();
    count = doc?.count ?? limit + 1;
  } else {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
    const entry = memory.get(key) ?? { count: 0, resetAt };
    entry.count += 1;
    memory.set(key, entry);
    count = entry.count;
  }
  return {
    allowed: count <= limit,
    retryAfterSec: Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}

export async function reset(scope: string, id: string, windowMs: number): Promise<void> {
  const { key } = bucketFor(scope, id, windowMs, Date.now());
  if (isDbConfigured()) {
    await connectDb();
    await LoginAttemptModel.deleteOne({ key });
  } else {
    memory.delete(key);
  }
}
