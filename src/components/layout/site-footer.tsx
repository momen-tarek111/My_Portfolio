import Link from "next/link";
import { Container } from "./container";
import { navItems } from "@/config/nav";
import { SocialLinks } from "@/components/ui/social-links";
import { getSiteSettings } from "@/services";

const moreLinks = [
  { label: "Education", href: "/about#education" },
  { label: "Certificates", href: "/certificates" },
  { label: "Privacy", href: "/privacy" },
];

const linkClass =
  "text-muted hover:text-accent group inline-flex items-center py-2 text-sm transition-colors";

function FooterLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className={linkClass}>
      <span
        aria-hidden="true"
        className="bg-accent h-px w-0 transition-[width,margin] group-hover:mr-2 group-hover:w-3 motion-reduce:transition-none"
      />
      {children}
    </Link>
  );
}

export async function SiteFooter() {
  const s = await getSiteSettings();
  return (
    <footer className="border-line bg-code/40 relative mt-24 border-t">
      <span
        aria-hidden="true"
        className="from-accent via-accent-2 absolute inset-x-0 -top-px h-px bg-gradient-to-r to-transparent"
      />
      <Container className="grid grid-cols-1 gap-12 py-14 md:grid-cols-2 lg:grid-cols-[1.3fr_0.7fr_0.7fr_1.4fr]">
        <div className="space-y-4">
          <p className="text-2xl font-semibold tracking-tight">{s.name}</p>
          <p className="text-accent font-mono text-sm">{s.primaryTitle}</p>
          <p className="text-muted flex items-center gap-2 text-sm">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z" />
            </svg>
            {s.location}
          </p>
        </div>

        <nav aria-label="Footer">
          <p className="text-muted mb-3 font-mono text-xs tracking-widest uppercase">
            Explore
          </p>
          <ul>
            {navItems
              .filter((i) => !i.target)
              .map((i) => (
                <li key={i.href}>
                  <FooterLink href={i.href}>{i.label}</FooterLink>
                </li>
              ))}
          </ul>
        </nav>

        <nav aria-label="More">
          <p className="text-muted mb-3 font-mono text-xs tracking-widest uppercase">
            More
          </p>
          <ul>
            {moreLinks.map((i) => (
              <li key={i.href}>
                <FooterLink href={i.href}>{i.label}</FooterLink>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="text-muted mb-3 font-mono text-xs tracking-widest uppercase">
            Find me
          </p>
          <SocialLinks
            stacked
            githubUrl={s.githubUrl}
            linkedinUrl={s.linkedinUrl}
            whatsappUrl={s.whatsappUrl}
            email={s.email}
          />
        </div>
      </Container>

      <div className="border-line border-t">
        <Container className="flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-muted font-mono text-xs">
              © {new Date().getFullYear()} {s.fullName}
            </p>
            <p className="text-muted mt-2 text-xs">
              This site uses anonymous usage analytics to improve the experience.{" "}
              <Link
                href="/privacy"
                className="hover:text-accent underline underline-offset-4"
              >
                Privacy
              </Link>
            </p>
          </div>
          <a
            href="#main"
            className="border-line text-muted hover:border-accent hover:text-accent inline-flex h-9 w-fit items-center gap-2 rounded-full border px-4 text-xs transition-colors"
          >
            Back to top <span aria-hidden="true">↑</span>
          </a>
        </Container>
      </div>
    </footer>
  );
}
