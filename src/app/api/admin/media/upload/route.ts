import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/auth/guard";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { destroyImage, getCloudinaryConfig, uploadImage } from "@/lib/media/cloudinary";
import { processImageUpload } from "@/lib/media/upload";
import { MediaModel } from "@/models/media";

export const POST = withAdmin(async (req) => {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  let reply;
  try {
    reply = await processImageUpload(form, {
      cloudinary: getCloudinaryConfig(),
      dbReady: isDbConfigured(),
      upload: (cfg, f) => uploadImage(cfg, f),
      discard: (cfg, publicId) => destroyImage(cfg, publicId),
      save: async ({ up, filename, alt, caption }) => {
        await connectDb();
        const doc = await MediaModel.create({ ...up, filename, alt, caption });
        return { id: String(doc._id) };
      },
    });
  } catch (e) {
    console.error("[admin] image upload failed:", e);
    return NextResponse.json(
      { error: "Something went wrong. Try again." },
      { status: 500 },
    );
  }
  if (reply.status === 201) revalidatePath("/admin/media");
  return NextResponse.json(reply.body, { status: reply.status });
});
