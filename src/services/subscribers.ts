import "server-only";
import { Types } from "mongoose";
import { siteConfig } from "@/config/site";
import { getEmailConfig, sendEmail } from "@/lib/contact/email";
import { connectDb } from "@/lib/db/connect";
import { isObjectId } from "@/lib/admin/form";
import { escapeRegex } from "@/lib/media/sniff";
import {
  type NewSubscriber,
  type SubscriberRecord,
  type SubscriberStore,
  requestSubscription,
} from "@/lib/subscribers/lifecycle";
import {
  buildConfirmationEmail,
  buildUpdateEmail,
  confirmUrl,
  oneClickUrl,
  unsubscribeUrl,
} from "@/lib/subscribers/email";
import {
  type FinishResult,
  type NotifyStore,
  type NotifySummary,
  notifySubscribers,
} from "@/lib/subscribers/notify";
import { tokenSecret, unsubscribeToken } from "@/lib/subscribers/tokens";
import {
  type NotificationType,
  type SubscriberFilter,
} from "@/lib/validation/subscriber";
import { NotificationLogModel } from "@/models/notification-log";
import { SubscriberModel } from "@/models/subscriber";
import { getSiteSettings } from "@/services/profile";

export const PAGE_SIZE = 25;
const STALE_PENDING_MS = 15 * 60_000;

const isDuplicateKey = (e: unknown) =>
  typeof e === "object" && e !== null && (e as { code?: number }).code === 11000;

const toRecord = (d: Record<string, unknown> & { _id: unknown }): SubscriberRecord => ({
  id: String(d._id),
  email: d.email as string,
  confirmed: Boolean(d.confirmed),
  confirmationTokenHash: (d.confirmationTokenHash as string) || undefined,
  confirmationExpiresAt: d.confirmationExpiresAt as Date | undefined,
  confirmationSentAt: d.confirmationSentAt as Date | undefined,
  unsubscribeTokenHash: d.unsubscribeTokenHash as string,
  subscribedAt: d.subscribedAt as Date,
  confirmedAt: d.confirmedAt as Date | undefined,
  purgeAt: d.purgeAt as Date | undefined,
});

/** MongoDB implementation of the lifecycle store. */
export const mongoSubscriberStore: SubscriberStore = {
  async findByEmail(email) {
    await connectDb();
    const d = await SubscriberModel.findOne({ email }).lean();
    return d ? toRecord(d as never) : null;
  },
  async findByConfirmationHash(hash) {
    await connectDb();
    const d = await SubscriberModel.findOne({ confirmationTokenHash: hash }).lean();
    return d ? toRecord(d as never) : null;
  },
  async findByUnsubscribeHash(hash) {
    await connectDb();
    const d = await SubscriberModel.findOne({ unsubscribeTokenHash: hash }).lean();
    return d ? toRecord(d as never) : null;
  },
  async create(rec: NewSubscriber) {
    await connectDb();
    try {
      await SubscriberModel.create(rec);
      return "created";
    } catch (e) {
      if (isDuplicateKey(e)) return "duplicate";
      throw e;
    }
  },
  async update(id, set, unset = []) {
    await connectDb();
    await SubscriberModel.updateOne(
      { _id: id },
      {
        ...(Object.keys(set).length ? { $set: set } : {}),
        ...(unset.length ? { $unset: Object.fromEntries(unset.map((k) => [k, 1])) } : {}),
      },
    );
  },
  async remove(id) {
    await connectDb();
    await SubscriberModel.deleteOne({ _id: id });
  },
};

/** Sends the confirmation email. Never throws; the pending record is already saved. */
export async function sendConfirmationEmail(email: string, token: string) {
  try {
    const cfg = getEmailConfig();
    const settings = await getSiteSettings().catch(() => null);
    const res = await sendEmail(
      cfg,
      buildConfirmationEmail({
        to: email,
        from: cfg?.from ?? "",
        siteName: settings?.name ?? siteConfig.name,
        confirmLink: confirmUrl(siteConfig.url, token),
      }),
    );
    if (res.status !== "sent")
      console.error("[subscribers] confirmation email", res.status, res.detail ?? "");
  } catch (e) {
    console.error(
      "[subscribers] confirmation email step failed:",
      e instanceof Error ? e.name : "error",
    );
  }
}

/** Public sign-up: registers (or refreshes) a pending subscriber. Needs a token secret. */
export async function registerSubscriber(email: string) {
  const secret = tokenSecret();
  if (!secret) throw new Error("No subscriber token secret configured");
  return requestSubscription(mongoSubscriberStore, email, secret);
}

// ---------------------------------------------------------------- admin reads

export type SubscriberRow = {
  id: string;
  email: string;
  confirmed: boolean;
  subscribedAt: string;
  confirmedAt?: string;
  confirmationSentAt?: string;
};

const where = (filter: SubscriberFilter, q: string) => {
  const status =
    filter === "confirmed"
      ? { confirmed: true }
      : filter === "unconfirmed"
        ? { confirmed: false }
        : {};
  const term = q.trim().slice(0, 80);
  return term
    ? { ...status, email: { $regex: escapeRegex(term), $options: "i" } }
    : status;
};

export async function listSubscribers(filter: SubscriberFilter, q: string, page: number) {
  await connectDb();
  const p = Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 1;
  const [docs, total] = await Promise.all([
    SubscriberModel.find(where(filter, q))
      .sort({ subscribedAt: -1 })
      .skip((p - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    SubscriberModel.countDocuments(where(filter, q)),
  ]);
  const rows: SubscriberRow[] = docs.map((d) => ({
    id: String(d._id),
    email: d.email,
    confirmed: Boolean(d.confirmed),
    subscribedAt: d.subscribedAt.toISOString(),
    confirmedAt: d.confirmedAt?.toISOString(),
    confirmationSentAt: d.confirmationSentAt?.toISOString(),
  }));
  return { rows, total, page: p, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function subscriberCounts() {
  await connectDb();
  const [confirmed, unconfirmed] = await Promise.all([
    SubscriberModel.countDocuments({ confirmed: true }),
    SubscriberModel.countDocuments({ confirmed: false }),
  ]);
  return { confirmed, unconfirmed, total: confirmed + unconfirmed };
}

export type NotificationRow = {
  type: NotificationType;
  entityId: string;
  label: string;
  at: string;
  sent: number;
  failed: number;
  skipped: number;
  pending: number;
};

/** Recent publications that were sent to subscribers, with per-status counts. */
export async function recentNotifications(limit = 10): Promise<NotificationRow[]> {
  await connectDb();
  const groups = await NotificationLogModel.aggregate<{
    _id: { type: NotificationType; entityId: string };
    label: string;
    at: Date;
    statuses: string[];
  }>([
    {
      $group: {
        _id: { type: "$type", entityId: "$entityId" },
        label: { $last: "$entityLabel" },
        at: { $max: "$createdAt" },
        statuses: { $push: "$status" },
      },
    },
    { $sort: { at: -1 } },
    { $limit: Math.min(50, Math.max(1, limit)) },
  ]);
  return groups.map((g) => {
    const n = (s: string) => g.statuses.filter((x) => x === s).length;
    return {
      type: g._id.type,
      entityId: g._id.entityId,
      label: g.label || g._id.entityId,
      at: g.at.toISOString(),
      sent: n("sent"),
      failed: n("failed"),
      skipped: n("skipped"),
      pending: n("pending"),
    };
  });
}

/** Admin removal (also reachable by the person themselves via the unsubscribe link). */
export async function removeSubscriberById(id: string): Promise<boolean> {
  if (!isObjectId(id)) return false;
  await connectDb();
  return (await SubscriberModel.deleteOne({ _id: id })).deletedCount === 1;
}

// ------------------------------------------------------------- notifications

export const mongoNotifyStore: NotifyStore = {
  async listConfirmed(limit) {
    await connectDb();
    const docs = await SubscriberModel.find({ confirmed: true })
      .sort({ confirmedAt: 1 })
      .limit(limit)
      .select("email")
      .lean();
    return docs.map((d) => ({ id: String(d._id), email: d.email }));
  },
  async claim({ type, entityId, label }, subscriberId, now) {
    await connectDb();
    const sid = new Types.ObjectId(subscriberId);
    try {
      await NotificationLogModel.create({
        type,
        entityId,
        entityLabel: label.slice(0, 200),
        subscriberId: sid,
        status: "pending",
      });
      return true;
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
    }
    // Already has a row: retry only failed/skipped sends, or one stuck "pending" after a crash.
    const stale = new Date(now.getTime() - STALE_PENDING_MS);
    const r = await NotificationLogModel.updateOne(
      {
        type,
        entityId,
        subscriberId: sid,
        $or: [
          { status: { $in: ["failed", "skipped"] } },
          { status: "pending", updatedAt: { $lt: stale } },
        ],
      },
      { $set: { status: "pending" }, $unset: { error: 1 } },
    );
    return r.modifiedCount === 1;
  },
  async finish({ type, entityId }, subscriberId, result: FinishResult, now) {
    await connectDb();
    await NotificationLogModel.updateOne(
      { type, entityId, subscriberId: new Types.ObjectId(subscriberId) },
      {
        $set: {
          status: result.status,
          ...(result.providerMessageId && {
            providerMessageId: result.providerMessageId,
          }),
          ...(result.status === "sent" && { sentAt: now }),
          ...(result.error && { error: result.error.slice(0, 300) }),
        },
      },
    );
  },
};

export type Publication =
  | {
      type: "project";
      entityId: string;
      title: string;
      slug: string;
      summary?: string;
      category?: string;
    }
  | {
      type: "experience";
      entityId: string;
      title: string; // role
      company: string;
      summary?: string;
      dates?: string;
    };

/**
 * Emails a published project or role to confirmed subscribers (each at most once). Never throws.
 * Returns null when it could not run (no token secret, database error).
 */
export async function notifyAboutPublication(
  p: Publication,
): Promise<NotifySummary | null> {
  try {
    const secret = tokenSecret();
    if (!secret) {
      console.error("[subscribers] notifications need AUTH_SECRET or SUBSCRIBER_SECRET");
      return null;
    }
    const cfg = getEmailConfig();
    const settings = await getSiteSettings().catch(() => null);
    const siteName = settings?.name ?? siteConfig.name;
    const link =
      p.type === "project"
        ? `${siteConfig.url}/projects/${p.slug}`
        : `${siteConfig.url}/experience`;
    return await notifySubscribers({
      type: p.type,
      entityId: p.entityId,
      label: p.type === "project" ? p.title : `${p.title} at ${p.company}`,
      store: mongoNotifyStore,
      delayMs: 250, // stay well under the email provider's per-second limit
      send: (mail) => sendEmail(cfg, mail),
      build: (r) => {
        const token = unsubscribeToken(r.email, secret);
        const common = {
          to: r.email,
          from: cfg?.from ?? "",
          siteName,
          link,
          unsubscribeLink: unsubscribeUrl(siteConfig.url, token),
          oneClickLink: oneClickUrl(siteConfig.url, token),
        };
        return p.type === "project"
          ? buildUpdateEmail({
              ...common,
              kind: "project",
              title: p.title,
              summary: p.summary,
              meta: p.category,
            })
          : buildUpdateEmail({
              ...common,
              kind: "experience",
              title: p.title,
              summary: p.summary,
              meta: [p.company, p.dates].filter(Boolean).join(" · "),
            });
      },
    });
  } catch (e) {
    console.error(
      "[subscribers] notification run failed:",
      e instanceof Error ? e.name : "error",
    );
    return null;
  }
}

/** Re-sends a fresh confirmation link to one unconfirmed subscriber (admin action). */
export async function resendConfirmationFor(id: string) {
  if (!isObjectId(id)) return { ok: false as const, message: "Invalid request." };
  const secret = tokenSecret();
  if (!secret)
    return {
      ok: false as const,
      message: "Set AUTH_SECRET (or SUBSCRIBER_SECRET) first.",
    };
  await connectDb();
  const d = await SubscriberModel.findById(id).lean();
  if (!d) return { ok: false as const, message: "That subscriber no longer exists." };
  if (d.confirmed) return { ok: false as const, message: "Already confirmed." };
  const r = await requestSubscription(mongoSubscriberStore, d.email, secret, new Date(), {
    ignoreCooldown: true,
  });
  if (r.outcome !== "resent" && r.outcome !== "created")
    return { ok: false as const, message: "Couldn't create a new link." };
  await sendConfirmationEmail(d.email, r.token);
  return { ok: true as const };
}
