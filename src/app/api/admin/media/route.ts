import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/auth/guard";
import { isDbConfigured } from "@/lib/db/connect";
import { thumbUrl } from "@/lib/media/urls";
import { listLibrary } from "@/services/media-admin";

/** Library listing for the media picker (search with ?q=). */
export const GET = withAdmin(async (req) => {
  if (!isDbConfigured())
    return NextResponse.json(
      { error: "The database isn't configured." },
      { status: 503 },
    );
  const q = new URL(req.url).searchParams.get("q") ?? "";
  let assets;
  try {
    assets = await listLibrary(q, 60);
  } catch (e) {
    console.error("[admin] media list failed:", e);
    return NextResponse.json({ error: "Couldn't load the library." }, { status: 503 });
  }
  return NextResponse.json({
    assets: assets.map((a) => ({
      id: a.id,
      thumb: thumbUrl(a.url, 160),
      alt: a.alt,
      filename: a.filename,
    })),
  });
});
