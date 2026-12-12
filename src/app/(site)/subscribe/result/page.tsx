import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Updates",
  robots: { index: false, follow: false },
};

const MESSAGES: Record<string, { title: string; text: string; retry?: boolean }> = {
  check: {
    title: "Check your inbox",
    text: "I sent a link to confirm your email. If it doesn't arrive in a few minutes, check spam. You won't be added until you confirm.",
  },
  confirmed: {
    title: "You're subscribed",
    text: "Thanks! You'll get an email when I publish a new project or role. Every email has an unsubscribe link.",
  },
  already: {
    title: "Already confirmed",
    text: "This email address is already confirmed. Nothing more to do.",
  },
  expired: {
    title: "That link has expired",
    text: "Confirmation links work for 48 hours. Sign up again from the home page and I'll send a new one.",
    retry: true,
  },
  invalid: {
    title: "That link isn't valid",
    text: "It may have been used already, or the address was removed. If you wanted to subscribe, sign up again from the home page.",
    retry: true,
  },
  unsubscribed: {
    title: "You're unsubscribed",
    text: "Your email address has been deleted and you won't get any more updates. You're welcome to sign up again any time.",
  },
  problem: {
    title: "Something went wrong",
    text: "I couldn't complete that right now. Please try again in a little while, or contact me.",
    retry: true,
  },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const m = MESSAGES[status ?? ""] ?? MESSAGES.problem;
  return (
    <Container width="prose" className="py-24">
      <h1 className="text-3xl font-semibold tracking-tight">{m.title}</h1>
      <p role="status" className="text-muted mt-3">
        {m.text}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button href="/">Back to home</Button>
        {m.retry && (
          <Button href="/contact" variant="secondary">
            Contact me
          </Button>
        )}
      </div>
    </Container>
  );
}
