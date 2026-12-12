import { createHash } from "node:crypto";

export type SpamVerdict = { drop: boolean; flags: string[] };

const URL_RE = /https?:\/\/|www\./gi; // global: only used with match() below
const HAS_URL = /https?:\/\/|www\./i; // stateless: safe with test()

/**
 * Cheap, explainable checks. A filled honeypot is dropped silently (only bots fill hidden fields).
 * Everything else is only *flagged*: the message is kept (archived, no notification) so a real person
 * is never lost to a false positive.
 */
export function assessSubmission(i: {
  honeypot?: unknown;
  elapsedMs?: unknown;
  name: string;
  subject: string;
  message: string;
}): SpamVerdict {
  if (typeof i.honeypot === "string" && i.honeypot.trim() !== "")
    return { drop: true, flags: ["honeypot"] };
  const flags: string[] = [];
  if (
    typeof i.elapsedMs === "number" &&
    Number.isFinite(i.elapsedMs) &&
    i.elapsedMs >= 0 &&
    i.elapsedMs < 1500
  )
    flags.push("too-fast");
  if ((i.message.match(URL_RE) ?? []).length > 2) flags.push("many-links");
  if (HAS_URL.test(i.name) || HAS_URL.test(i.subject))
    flags.push("link-in-name-or-subject");
  if (/(.)\1{24,}/u.test(i.message)) flags.push("repeated-characters");
  return { drop: false, flags };
}

/** Same sender + same text = same fingerprint (used to ignore accidental double submits). */
export const fingerprint = (email: string, message: string) =>
  createHash("sha256").update(`${email.toLowerCase()}\n${message}`).digest("hex");

export const hashIp = (ip: string, salt = process.env.AUTH_SECRET ?? "") =>
  createHash("sha256").update(`${ip}|${salt}`).digest("hex").slice(0, 32);
