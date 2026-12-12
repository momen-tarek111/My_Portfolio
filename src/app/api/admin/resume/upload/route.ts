import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/auth/guard";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { processResumeUpload } from "@/lib/media/upload";
import { ResumeModel } from "@/models/resume-version";

export const POST = withAdmin(async (req) => {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  let reply;
  try {
    reply = await processResumeUpload(form, {
      dbReady: isDbConfigured(),
      count: async () => (await connectDb(), ResumeModel.countDocuments()),
      insert: async (d) => {
        await connectDb();
        const doc = await ResumeModel.create({
          ...d,
          data: Buffer.from(d.data),
          current: false,
        });
        return { id: String(doc._id) };
      },
      makeCurrent: async (id) => {
        await ResumeModel.updateMany(
          { current: true, _id: { $ne: id } },
          { $set: { current: false } },
        );
        await ResumeModel.updateOne({ _id: id }, { $set: { current: true } });
      },
    });
  } catch (e) {
    console.error("[admin] resume upload failed:", e);
    return NextResponse.json(
      { error: "Couldn't reach the database. Nothing was saved." },
      { status: 503 },
    );
  }
  if (reply.status === 201) {
    revalidatePath("/", "layout");
    revalidatePath("/admin/resume");
  }
  return NextResponse.json(reply.body, { status: reply.status });
});
