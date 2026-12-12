import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { EventModel } from "@/models/analytics";
import { expireAtFor, retentionDays } from "./retention";
import { parseUserAgent } from "./ua";

/**
 * Server-side conversion events. These are recorded where the action really happens (the resume file is served,
 * a message is saved), so they are accurate even with JavaScript off, and the browser can never fake them.
 * Best effort: failures are swallowed so analytics can never break the action itself.
 */
export async function recordServerEvent(
  name: "cv_view" | "cv_download" | "contact_submit" | "subscriber_signup",
  o: { path?: string; userAgent?: string | null; skip?: boolean } = {},
): Promise<void> {
  try {
    if (o.skip || !isDbConfigured()) return;
    if (o.userAgent !== undefined && parseUserAgent(o.userAgent).bot) return;
    await connectDb();
    const now = new Date();
    await EventModel.create({
      name,
      path: o.path,
      createdAt: now,
      expireAt: expireAtFor(now, retentionDays()),
    });
  } catch (e) {
    console.error(
      "[analytics] couldn't record",
      name,
      e instanceof Error ? e.name : "error",
    );
  }
}
