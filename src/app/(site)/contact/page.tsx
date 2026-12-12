import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/layout/container";
import { AvailabilityBadge } from "@/components/ui/availability-badge";
import { resolveAvailability } from "@/lib/availability";
import { getSiteSettings } from "@/services";
import { ContactForm } from "./contact-form";

export const revalidate = 60;

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description: "Get in touch with Momen Tarek about projects and roles.",
  path: "/contact",
});

export default async function ContactPage() {
  const s = await getSiteSettings();
  const socials = [
    { label: "GitHub", url: s.githubUrl },
    { label: "LinkedIn", url: s.linkedinUrl },
  ].filter((x): x is { label: string; url: string } => Boolean(x.url));

  return (
    <Container className="grid grid-cols-1 gap-16 py-16 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Contact</h1>
        <p className="text-muted mt-3 max-w-prose">
          Tell me about the project or role. I&apos;ll reply by email.
        </p>
        <AvailabilityBadge availability={resolveAvailability(s)} className="mt-5" />
        <div className="mt-10">
          <ContactForm email={s.email} />
        </div>
      </div>
      <aside aria-label="Other ways to reach me" className="space-y-6 lg:pt-20">
        <div>
          <p className="text-muted font-mono text-sm">Email</p>
          <a
            href={`mailto:${s.email}`}
            className="hover:text-accent inline-block py-1 break-all"
          >
            {s.email}
          </a>
        </div>
        {socials.map((x) => (
          <div key={x.url}>
            <p className="text-muted font-mono text-sm">{x.label}</p>
            <a
              href={x.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-accent inline-block py-1 break-all"
            >
              {x.url.replace("https://", "")}
            </a>
          </div>
        ))}
        <div>
          <p className="text-muted font-mono text-sm">Location</p>
          <p>{s.location}</p>
        </div>
      </aside>
    </Container>
  );
}
