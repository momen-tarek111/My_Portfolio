import { after } from "next/server";
import { isAdminSession } from "@/lib/analytics/admin";
import { recordServerEvent } from "@/lib/analytics/record";
import { sanitizeFilename } from "@/lib/media/sniff";
import { getSiteSettings } from "@/services";
import { getCurrentResumeFile } from "@/services/resume";

/**
 * Serves the current resume. "view" (inline) and "download" (attachment) are separate URLs on purpose:
 * Phase 13 analytics records them as different events without any client-side guessing.
 */
export async function serveResume(
  request: Request,
  disposition: "inline" | "attachment",
): Promise<Response> {
  const file = await getCurrentResumeFile();
  if (!file)
    return new Response("Resume not available", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });

  const etag = `"${file.sha256}"`;
  if (request.headers.get("if-none-match") === etag)
    return new Response(null, { status: 304, headers: { ETag: etag } });

  // Counted where the file is actually served (not on 304 revalidations), never for bots or the site owner.
  const skip = await isAdminSession();
  const userAgent = request.headers.get("user-agent");
  after(() =>
    recordServerEvent(disposition === "inline" ? "cv_view" : "cv_download", {
      path: "/resume",
      userAgent,
      skip,
    }),
  );

  const { name } = await getSiteSettings();
  const filename = sanitizeFilename(`${name} CV.pdf`, "CV.pdf");
  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(file.data.byteLength),
      "Content-Disposition": `${disposition}; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=0, must-revalidate",
      ETag: etag,
    },
  });
}
