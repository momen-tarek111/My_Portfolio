import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/auth/guard";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { isObjectId } from "@/lib/admin/form";
import { ResumeModel } from "@/models/resume-version";
import { toBytes } from "@/services/resume";
/** Admin-only preview of any saved version (the public site only ever serves the current one). */
export const GET = withAdmin<{ params: Promise<{ id: string }> }>(
  async (_req, { params }) => {
    const { id } = await params;
    if (!isObjectId(id) || !isDbConfigured())
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    await connectDb();
    const d = await ResumeModel.findById(id).lean();
    if (!d) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return new Response(Buffer.from(toBytes(d.data)), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="resume.pdf"',
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
);
