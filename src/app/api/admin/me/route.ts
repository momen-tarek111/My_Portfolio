import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/auth/guard";

export const GET = withAdmin(async (_req, _ctx, session) =>
  NextResponse.json({
    email: session.email,
    expiresAt: new Date(session.expiresAt).toISOString(),
  }),
);
