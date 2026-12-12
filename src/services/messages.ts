import "server-only";
import { connectDb } from "@/lib/db/connect";
import { isObjectId } from "@/lib/admin/form";
import { escapeRegex } from "@/lib/media/sniff";
import type { MessageStatus } from "@/lib/validation/contact";
import { ContactMessageModel } from "@/models/contact-message";

export const PAGE_SIZE = 20;
export const FILTERS = ["inbox", "unread", "read", "archived"] as const;
export type MessageFilter = (typeof FILTERS)[number];
export const isFilter = (v: unknown): v is MessageFilter =>
  typeof v === "string" && (FILTERS as readonly string[]).includes(v);

export type MessageRow = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: MessageStatus;
  flags: string[];
  emailStatus: string;
  emailDetail?: string;
  createdAt: string;
  readAt?: string;
};

const where = (filter: MessageFilter, q: string) => {
  const status =
    filter === "inbox"
      ? { status: { $in: ["new", "read"] as MessageStatus[] } }
      : filter === "unread"
        ? { status: "new" as MessageStatus }
        : { status: filter as MessageStatus };
  const term = q.trim().slice(0, 80);
  const search = term
    ? {
        $or: ["name", "email", "subject", "message"].map((f) => ({
          [f]: { $regex: escapeRegex(term), $options: "i" },
        })),
      }
    : {};
  return { ...status, ...search };
};

const toRow = (d: Record<string, unknown> & { _id: unknown }): MessageRow => ({
  id: String(d._id),
  name: d.name as string,
  email: d.email as string,
  subject: d.subject as string,
  message: d.message as string,
  status: d.status as MessageStatus,
  flags: (d.flags as string[]) ?? [],
  emailStatus: (d.emailStatus as string) ?? "pending",
  emailDetail: (d.emailDetail as string) || undefined,
  createdAt: (d.createdAt as Date).toISOString(),
  readAt: (d.readAt as Date | undefined)?.toISOString(),
});

export async function listMessages(filter: MessageFilter, q: string, page: number) {
  await connectDb();
  const p = Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 1;
  const [docs, total] = await Promise.all([
    ContactMessageModel.find(where(filter, q))
      .sort({ createdAt: -1 })
      .skip((p - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    ContactMessageModel.countDocuments(where(filter, q)),
  ]);
  return {
    rows: docs.map((d) => toRow(d as never)),
    total,
    page: p,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

export async function getMessage(id: string): Promise<MessageRow | null> {
  if (!isObjectId(id)) return null;
  await connectDb();
  const d = await ContactMessageModel.findById(id).lean();
  return d ? toRow(d as never) : null;
}

export async function messageCounts() {
  await connectDb();
  const [unread, read, archived] = await Promise.all(
    (["new", "read", "archived"] as MessageStatus[]).map((s) =>
      ContactMessageModel.countDocuments({ status: s }),
    ),
  );
  return { unread, read, archived, inbox: unread + read };
}

export const unreadCount = async () => (
  await connectDb(),
  ContactMessageModel.countDocuments({ status: "new" })
);
