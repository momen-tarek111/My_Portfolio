import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/layout/container";
import { retentionDays } from "@/lib/analytics/retention";

export const metadata: Metadata = pageMetadata({
  title: "Privacy",
  description: "What anonymous usage analytics this site collects, and what it does not.",
  path: "/privacy",
});

const Li = ({ children }: { children: React.ReactNode }) => (
  <li className="pl-1">{children}</li>
);

export default function PrivacyPage() {
  const days = retentionDays();
  return (
    <Container width="prose" className="py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Privacy</h1>
      <p className="text-muted mt-3">
        This site uses anonymous usage analytics to improve the experience. It is
        first-party: the data stays in this site&apos;s own database and is not shared
        with anyone.
      </p>

      <h2 className="mt-10 text-xl font-semibold">What is collected</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <Li>
          A random identifier stored in your browser (
          <code className="font-mono">localStorage</code>), so repeat visits can be
          recognised without knowing who you are. It is not a cookie and is not linked to
          your name or email.
        </Li>
        <Li>
          Which pages you open, and roughly how long each stays in view (only while the
          tab is visible).
        </Li>
        <Li>
          The website you came from, reduced to its domain (for example{" "}
          <em>google.com</em>). Paths, search terms and query strings are discarded.
        </Li>
        <Li>
          Your device type (desktop, mobile or tablet), browser and operating system, as
          broad categories only.
        </Li>
        <Li>
          Clicks on a few key links: GitHub, LinkedIn, email, WhatsApp and project links,
          plus resume views and downloads.
        </Li>
        <Li>
          If you send a message through the contact form, what you write is stored so it
          can be answered. That is separate from analytics.
        </Li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold">Email updates</h2>
      <p className="mt-3">
        If you sign up for updates, your email address is stored so you can be told when a
        new project or role is published. You get a confirmation email first and are only
        added once you click the link; sign-ups that are never confirmed are deleted
        automatically after 14 days. Every update email has an unsubscribe link, and
        unsubscribing deletes your address. It is not shared with anyone and is only used
        for these emails.
      </p>

      <h2 className="mt-10 text-xl font-semibold">What is not collected</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <Li>
          No IP addresses are stored with analytics data, and no user-agent strings.
        </Li>
        <Li>
          No cookies, no fingerprinting, no advertising or cross-site tracking, and no
          third-party analytics services.
        </Li>
        <Li>
          Nothing is collected when your browser sends <em>Do Not Track</em> or{" "}
          <em>Global Privacy Control</em>.
        </Li>
      </ul>

      <h2 className="mt-10 text-xl font-semibold">How long it is kept</h2>
      <p className="mt-3">
        Detailed records are deleted automatically after {days} days. Only daily totals
        (for example, visits per day) are kept longer.
      </p>

      <h2 className="mt-10 text-xl font-semibold">Your choices</h2>
      <p className="mt-3">
        Turn on Do Not Track or Global Privacy Control in your browser, or clear this
        site&apos;s stored data, and the identifier is gone. For anything else, use the
        contact page.
      </p>
    </Container>
  );
}
