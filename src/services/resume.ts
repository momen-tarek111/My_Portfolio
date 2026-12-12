import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { ResumeModel } from "@/models/resume-version";
export function toBytes(v: unknown): Uint8Array {
  if (v instanceof Uint8Array) return v;
  const b = v as { buffer?: unknown; position?: unknown } | null;
  if (b && b.buffer instanceof Uint8Array) {
    const end = typeof b.position === "number" ? b.position : b.buffer.length;
    return b.buffer.subarray(0, end);
  }
  return new Uint8Array(0);
}
export type ResumeMeta = { source: "db" | "file"; size: number; updatedAt?: string };
export type ResumeFile = { data: Uint8Array; sha256: string };

// Dev/offline fallback: a PDF dropped at public/resume-dev.pdf. Production uses the admin-managed resume.
const FALLBACK = path.join(process.cwd(), "public", "resume-dev.pdf");

export async function getCurrentResumeMeta(): Promise<ResumeMeta | null> {
  if (isDbConfigured()) {
    await connectDb();
    const d = await ResumeModel.findOne({ current: true })
      .select("size updatedAt")
      .lean();
    if (d)
      return {
        source: "db",
        size: d.size,
        updatedAt: (d as { updatedAt?: Date }).updatedAt?.toISOString(),
      };
  }
  if (existsSync(FALLBACK))
    return {
      source: "file",
      size: statSync(FALLBACK).size,
      updatedAt: statSync(FALLBACK).mtime.toISOString(),
    };
  return null;
}

export async function getCurrentResumeFile(): Promise<ResumeFile | null> {
  if (isDbConfigured()) {
    await connectDb();
    const d = await ResumeModel.findOne({ current: true }).lean();
    if (d) return { data: toBytes(d.data), sha256: d.sha256 };
  }
  if (existsSync(FALLBACK)) {
    const data = readFileSync(FALLBACK);
    return {
      data: new Uint8Array(data),
      sha256: createHash("sha256").update(data).digest("hex"),
    };
  }
  return null;
}
