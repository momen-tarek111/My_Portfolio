"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { isObjectId } from "@/lib/admin/form";
import { MESSAGE_STATUSES, type MessageStatus } from "@/lib/validation/contact";
import { ContactMessageModel } from "@/models/contact-message";

const refresh = () => revalidatePath("/admin", "layout"); // inbox, detail, sidebar badge and dashboard

/** Sets new / read / archived. "read" stamps readAt; "new" clears it. */
export async function setMessageStatus(
  id: string,
  status: string,
): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!isObjectId(id) || !(MESSAGE_STATUSES as readonly string[]).includes(status))
    return { ok: false, message: "Invalid request." };
  if (!isDbConfigured()) return { ok: false, message: "The database isn't configured." };
  try {
    await connectDb();
    const next = status as MessageStatus;
    const res = await ContactMessageModel.updateOne(
      { _id: id },
      next === "new"
        ? { $set: { status: next }, $unset: { readAt: 1 } }
        : next === "read"
          ? { $set: { status: next, readAt: new Date() } }
          : { $set: { status: next } },
    );
    if (res.matchedCount === 0)
      return { ok: false, message: "That message no longer exists." };
  } catch (e) {
    console.error("[admin] message status failed:", e);
    return { ok: false, message: "Couldn't update the message." };
  }
  refresh();
  return { ok: true };
}

/** Called when a "new" message is opened. Never downgrades an archived message. */
export async function markMessageRead(id: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  if (!isObjectId(id) || !isDbConfigured()) return { ok: false };
  try {
    await connectDb();
    await ContactMessageModel.updateOne(
      { _id: id, status: "new" },
      { $set: { status: "read", readAt: new Date() } },
    );
  } catch (e) {
    console.error("[admin] mark read failed:", e);
    return { ok: false };
  }
  refresh();
  return { ok: true };
}

export async function deleteMessage(id: string): Promise<void> {
  await requireAdmin();
  if (!isObjectId(id) || !isDbConfigured()) redirect("/admin/messages");
  try {
    await connectDb();
    await ContactMessageModel.deleteOne({ _id: id });
  } catch (e) {
    console.error("[admin] message delete failed:", e);
    redirect("/admin/messages?notice=error");
  }
  refresh();
  redirect("/admin/messages?notice=deleted");
}
