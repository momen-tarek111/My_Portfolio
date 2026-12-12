"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { isObjectId, type ActionState } from "@/lib/admin/form";
import {
  CloudinaryError,
  destroyImage,
  getCloudinaryConfig,
} from "@/lib/media/cloudinary";
import { MediaModel } from "@/models/media";
import { ProjectModel } from "@/models/project";
import { ResumeModel } from "@/models/resume-version";
import { CertificateModel } from "@/models/certificate";
import { EducationModel } from "@/models/education";
import { SiteSettingsModel } from "@/models/site-settings";
import { usageMap, type Usage } from "@/services/media-admin";

const refresh = () => {
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
};
const NO_DB = "The database isn't configured.";

const metaSchema = z.object({
  alt: z.string().trim().min(1, "Add alt text describing the image.").max(300),
  caption: z.string().trim().max(500).optional(),
});

export async function updateMedia(
  id: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireAdmin();
  if (!isObjectId(id)) return { message: "Invalid image." };
  if (!isDbConfigured()) return { message: NO_DB };
  const parsed = metaSchema.safeParse({
    alt: fd.get("alt"),
    caption: (fd.get("caption") as string) || undefined,
  });
  if (!parsed.success)
    return {
      errors: { alt: parsed.error.issues[0].message },
      message: "Fix the highlighted fields.",
    };
  try {
    await connectDb();
    const { alt, caption } = parsed.data;
    const res = await MediaModel.updateOne(
      { _id: id },
      caption ? { $set: { alt, caption } } : { $set: { alt }, $unset: { caption: 1 } },
    );
    if (res.matchedCount === 0) return { message: "That image no longer exists." };
  } catch (e) {
    console.error("[admin] media update failed:", e);
    return { message: "Couldn't save. Try again." };
  }
  refresh();
  return { ok: true, message: "Saved." };
}

export type DeleteMediaResult = {
  ok: boolean;
  needsForce?: boolean;
  usage?: Usage[];
  message?: string;
};

/** Deleting a referenced image requires force=true, and the references are cleaned up so nothing dangles. */
export async function deleteMedia(id: string, force = false): Promise<DeleteMediaResult> {
  await requireAdmin();
  if (!isObjectId(id)) return { ok: false, message: "Invalid image." };
  if (!isDbConfigured()) return { ok: false, message: NO_DB };
  try {
    await connectDb();
    const asset = await MediaModel.findById(id).lean();
    if (!asset) return { ok: true };
    const usage = (await usageMap()).get(id) ?? [];
    if (usage.length > 0 && !force) return { ok: false, needsForce: true, usage };

    const cfg = getCloudinaryConfig();
    if (cfg) {
      try {
        await destroyImage(cfg, asset.publicId);
      } catch (e) {
        if (e instanceof CloudinaryError)
          return { ok: false, message: `${e.message} Nothing was deleted.` };
        throw e;
      }
    }
    await Promise.all([
      ProjectModel.updateMany({ heroMedia: id }, { $unset: { heroMedia: 1 } }),
      ProjectModel.updateMany({ gallery: id }, { $pull: { gallery: id } }),
      SiteSettingsModel.updateOne({ ogImage: id }, { $unset: { ogImage: 1 } }),
      EducationModel.updateMany({ logo: id }, { $unset: { logo: 1 } }),
      CertificateModel.updateMany({ image: id }, { $unset: { image: 1 } }),
      SiteSettingsModel.updateOne({ profileImage: id }, { $unset: { profileImage: 1 } }),
    ]);
    await MediaModel.deleteOne({ _id: id });
  } catch (e) {
    console.error("[admin] media delete failed:", e);
    return { ok: false, message: "Couldn't delete the image. Try again." };
  }
  refresh();
  return { ok: true };
}

export async function setCurrentResume(
  id: string,
): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!isObjectId(id)) return { ok: false, message: "Invalid resume." };
  if (!isDbConfigured()) return { ok: false, message: NO_DB };
  try {
    await connectDb();
    if (!(await ResumeModel.exists({ _id: id })))
      return { ok: false, message: "That resume no longer exists." };
    await ResumeModel.updateMany(
      { current: true, _id: { $ne: id } },
      { $set: { current: false } },
    );
    await ResumeModel.updateOne({ _id: id }, { $set: { current: true } });
  } catch (e) {
    console.error("[admin] set current resume failed:", e);
    return { ok: false, message: "Couldn't update the current resume." };
  }
  refresh();
  return { ok: true };
}

export async function deleteResume(
  id: string,
): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (!isObjectId(id)) return { ok: false, message: "Invalid resume." };
  if (!isDbConfigured()) return { ok: false, message: NO_DB };
  try {
    await connectDb();
    await ResumeModel.deleteOne({ _id: id });
  } catch (e) {
    console.error("[admin] delete resume failed:", e);
    return { ok: false, message: "Couldn't delete the resume." };
  }
  refresh();
  return { ok: true };
}
