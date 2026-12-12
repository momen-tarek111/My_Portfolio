"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { type ActionState, fieldErrors } from "@/lib/admin/form";
import { siteSettingsInput } from "@/lib/validation/content";
import { SiteSettingsModel } from "@/models/site-settings";

const statusInput = siteSettingsInput.pick({
  currentStatus: true,
  currentStatusLabel: true,
});

/**
 * Sets (or clears) the availability status. An empty status hides the badge everywhere.
 * The label is optional: blank means "use the default wording for this status".
 */
export async function saveAvailability(
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireAdmin();
  if (!isDbConfigured())
    return {
      message:
        "The database isn't configured. Set MONGODB_URI and run `npm run seed` first.",
    };

  const rawStatus = fd.get("status");
  const rawLabel = fd.get("label");
  const values = {
    status: typeof rawStatus === "string" ? rawStatus : "",
    label: typeof rawLabel === "string" ? rawLabel : "",
  };
  const parsed = statusInput.safeParse({
    currentStatus: values.status === "" ? undefined : values.status,
    currentStatusLabel: values.label.trim() === "" ? undefined : values.label,
  });
  if (!parsed.success) {
    const e = fieldErrors(parsed.error);
    return {
      errors: { status: e.currentStatus ?? "", label: e.currentStatusLabel ?? "" },
      values,
      message: "Fix the highlighted fields.",
    };
  }
  const { currentStatus, currentStatusLabel } = parsed.data;

  try {
    await connectDb();
    const res = await SiteSettingsModel.updateOne(
      { key: "main" },
      currentStatus
        ? {
            $set: {
              currentStatus,
              currentStatusUpdatedAt: new Date(),
              ...(currentStatusLabel ? { currentStatusLabel } : {}),
            },
            ...(currentStatusLabel ? {} : { $unset: { currentStatusLabel: 1 } }),
          }
        : {
            $unset: {
              currentStatus: 1,
              currentStatusLabel: 1,
              currentStatusUpdatedAt: 1,
            },
          },
    );
    if (res.matchedCount === 0)
      return {
        message:
          "Site settings don't exist yet. Run `npm run seed` or save Site settings first.",
        values,
      };
  } catch (e) {
    console.error("[admin] availability save failed:", e);
    return { message: "Couldn't save. Check the connection and try again.", values };
  }
  revalidatePath("/", "layout"); // header, hero and contact page
  revalidatePath("/api/availability");
  return {
    ok: true,
    message: currentStatus
      ? "Saved. The public site shows your new status."
      : "Saved. No status is shown on the public site.",
    values,
  };
}
