import { z } from "zod";

/** Strips control characters, zero-width and bidi-override characters (used for spoofing) from visitor text. */
export const cleanText = (s: string) =>
  s
    .normalize("NFC")
    .replace(
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g,
      "",
    );

const oneLine = (label: string, max: number) =>
  z
    .string({ error: `Enter your ${label}.` })
    .transform((s) => cleanText(s).replace(/\s+/g, " ").trim())
    .pipe(
      z
        .string()
        .min(1, `Enter your ${label}.`)
        .max(max, `Keep the ${label} under ${max} characters.`),
    );

export const contactInput = z.object({
  name: oneLine("name", 100),
  email: z
    .string({ error: "Enter a valid email address, like name@example.com." })
    .transform((s) => cleanText(s).trim().toLowerCase())
    .pipe(
      z
        .email("Enter a valid email address, like name@example.com.")
        .max(254, "That email address is too long."),
    ),
  subject: oneLine("subject", 150),
  message: z
    .string({ error: "Write a message of at least 10 characters." })
    .transform((s) =>
      cleanText(s)
        .replace(/\r\n?/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
    )
    .pipe(
      z
        .string()
        .min(10, "Write a message of at least 10 characters.")
        .max(5000, "Keep the message under 5,000 characters."),
    ),
});

export type ContactInput = z.infer<typeof contactInput>;
export const MESSAGE_STATUSES = ["new", "read", "archived"] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];
