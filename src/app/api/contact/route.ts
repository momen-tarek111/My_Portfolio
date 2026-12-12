import { after } from "next/server";
import { NextResponse } from "next/server";
import { siteConfig } from "@/config/site";
import { clientIpFrom } from "@/lib/http/client-ip";
import { hit } from "@/lib/auth/rate-limit";
import { recordServerEvent } from "@/lib/analytics/record";
import { buildContactEmail, getEmailConfig, sendEmail } from "@/lib/contact/email";
import { MAX_BODY_BYTES, processContact } from "@/lib/contact/process";
import { hashIp } from "@/lib/contact/spam";
import { connectDb, isDbConfigured } from "@/lib/db/connect";
import { ContactMessageModel } from "@/models/contact-message";
import { getSiteSettings } from "@/services";

export const dynamic = "force-dynamic";

const DUP_WINDOW_MS = 10 * 60_000;

const clientIp = (req: Request) => clientIpFrom(req.headers);

export async function POST(req: Request) {
  const contentType = req.headers.get("content-type");
  const isForm = !!contentType?.includes("application/x-www-form-urlencoded");
  const declared = Number(req.headers.get("content-length") ?? 0);
  const reply =
    declared > MAX_BODY_BYTES
      ? {
          status: 413,
          body: { ok: false, error: "That message is too large." },
          headers: undefined,
        }
      : await processContact(
          {
            origin: req.headers.get("origin"),
            host: req.headers.get("host"),
            contentType,
            rawBody: await req.text(),
            ip: clientIp(req),
          },
          {
            dbReady: isDbConfigured(),
            rateLimit: hit,
            isDuplicate: async (fp) => {
              await connectDb();
              return Boolean(
                await ContactMessageModel.exists({
                  fingerprint: fp,
                  createdAt: { $gte: new Date(Date.now() - DUP_WINDOW_MS) },
                }),
              );
            },
            save: async (doc, ip) => {
              await connectDb();
              const created = await ContactMessageModel.create({
                ...doc,
                ipHash: hashIp(ip),
              });
              return { id: String(created._id) };
            },
            // Runs after the response is sent. A failed email is recorded on the message, never surfaced to the visitor.
            notify: (id, msg) =>
              after(async () => {
                await recordServerEvent("contact_submit", { path: "/contact" });
                try {
                  const cfg = getEmailConfig();
                  const settings = await getSiteSettings().catch(() => null);
                  const to = process.env.CONTACT_NOTIFY_EMAIL?.trim() || settings?.email;
                  const result = !to
                    ? {
                        status: "skipped" as const,
                        detail: "No notification address configured",
                      }
                    : await sendEmail(
                        cfg,
                        buildContactEmail(msg, {
                          id,
                          to,
                          from: cfg?.from ?? "",
                          adminUrl: siteConfig.url,
                        }),
                      );
                  await ContactMessageModel.updateOne(
                    { _id: id },
                    { $set: { emailStatus: result.status, emailDetail: result.detail } },
                  );
                } catch (e) {
                  console.error(
                    "[contact] notification step failed:",
                    e instanceof Error ? e.name : "error",
                  );
                }
              }),
          },
        );

  if (isForm) {
    // No-JS fallback: browsers can't show JSON, so send them to a static page.
    return new Response(null, {
      status: 303,
      headers: {
        Location: reply.status === 200 ? "/contact/sent" : "/contact/problem",
        "Cache-Control": "no-store",
      },
    });
  }
  return NextResponse.json(reply.body, {
    status: reply.status,
    headers: { "Cache-Control": "no-store", ...reply.headers },
  });
}
