"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { isDbConfigured } from "@/lib/db/connect";
import { removeSubscriberById, resendConfirmationFor } from "@/services/subscribers";

const refresh = () => revalidatePath("/admin", "layout"); // list, counts and dashboard tile

/** Removes a subscriber for good (their address is deleted). Used by the confirmation dialog. */
export async function deleteSubscriber(id: string): Promise<void> {
  await requireAdmin();
  let ok = false;
  if (isDbConfigured()) {
    try {
      ok = await removeSubscriberById(id);
    } catch (e) {
      console.error("[admin] subscriber delete failed:", e);
    }
  }
  refresh();
  redirect(`/admin/subscribers?notice=${ok ? "removed" : "error"}`);
}

/** Sends a fresh confirmation link to someone who hasn't confirmed yet. */
export async function resendConfirmation(
  id: string,
): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!isDbConfigured()) return { ok: false, message: "The database isn't configured." };
  try {
    const r = await resendConfirmationFor(id);
    if (!r.ok) return { ok: false, message: r.message };
  } catch (e) {
    console.error("[admin] resend confirmation failed:", e);
    return { ok: false, message: "Couldn't send the email." };
  }
  refresh();
  return { ok: true };
}
