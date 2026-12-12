import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { Container } from "@/components/layout/container";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

const colors = [
  { token: "bg", cls: "bg-bg", note: "Page background" },
  { token: "bg-2", cls: "bg-bg-2", note: "Raised surfaces" },
  { token: "fg", cls: "bg-fg", note: "Primary text" },
  { token: "muted", cls: "bg-muted", note: "Secondary text" },
  { token: "accent", cls: "bg-accent", note: "Actions, status" },
  { token: "accent-2", cls: "bg-accent-2", note: "Links, focus" },
  { token: "code", cls: "bg-code", note: "Code blocks" },
  { token: "line", cls: "bg-line", note: "Borders, dividers" },
];

const typeScale = [
  { cls: "text-4xl font-semibold tracking-tight", label: "4xl", sample: "Momen Tarek" },
  {
    cls: "text-3xl font-semibold tracking-tight",
    label: "3xl",
    sample: "Software Engineer",
  },
  { cls: "text-2xl font-semibold", label: "2xl", sample: "Selected projects" },
  { cls: "text-xl font-medium", label: "xl", sample: "Full Stack Developer" },
  {
    cls: "text-lg",
    label: "lg",
    sample: "Builds applications across .NET, Java and JavaScript.",
  },
  {
    cls: "text-base",
    label: "base",
    sample: "Body text stays in Inter at 16px with a 1.6 line height.",
  },
  { cls: "text-sm text-muted", label: "sm", sample: "Captions and metadata" },
  {
    cls: "text-xs text-muted font-mono",
    label: "xs",
    sample: "Technical labels use JetBrains Mono",
  },
];

const spacing = [1, 2, 4, 6, 8, 12, 16];
const shadows = ["shadow-1", "shadow-2", "shadow-3"];
const breakpoints = [
  ["sm", "640px"],
  ["md", "768px"],
  ["lg", "1024px"],
  ["xl", "1280px"],
  ["2xl", "1536px"],
];

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="border-line border-t py-12 md:py-16">
      <h2 id={id} className="text-2xl font-semibold">
        {title}
      </h2>
      <div className="mt-8">{children}</div>
    </section>
  );
}

export default function DesignSystemPage() {
  // Internal reference pages: not served in production unless SHOW_DEV_PAGES=true is set at build time.
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DEV_PAGES !== "true")
    notFound();
  return (
    <ThemeProvider>
      <main id="main">
        <Container>
          <header className="flex flex-wrap items-center justify-between gap-4 py-6">
            <Link href="/" className="hover:text-accent font-mono text-sm">
              Component showcase
            </Link>
            <ThemeToggle />
          </header>

          <div className="max-w-prose py-10 md:py-16">
            <p className="text-muted font-mono text-sm">design-system · phase 0</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">
              Tokens and primitives
            </h1>
            <p className="text-muted mt-4">
              Every value below is a semantic token. Switch the theme and the whole page
              follows. Nothing here depends on animation.
            </p>
          </div>

          <Section id="color" title="Color">
            <ul className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4">
              {colors.map((c) => (
                <li key={c.token}>
                  <div className={`${c.cls} border-line h-16 rounded-md border`} />
                  <p className="mt-2 font-mono text-sm">{c.token}</p>
                  <p className="text-muted text-sm">{c.note}</p>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="type" title="Typography">
            <dl className="divide-line divide-y">
              {typeScale.map((t) => (
                <div
                  key={t.label}
                  className="grid grid-cols-1 gap-2 py-4 md:grid-cols-[5rem_1fr] md:items-baseline"
                >
                  <dt className="text-muted font-mono text-xs">{t.label}</dt>
                  <dd className={t.cls}>{t.sample}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="spacing" title="Spacing">
            <p className="text-muted max-w-prose">
              Tailwind&apos;s 4px unit with an 8px rhythm: even steps for layout, odd
              steps for micro adjustments.
            </p>
            <ul className="mt-6 space-y-3">
              {spacing.map((s) => (
                <li key={s} className="flex items-center gap-4">
                  <span className="text-muted w-24 font-mono text-xs">
                    {s} · {s * 4}px
                  </span>
                  <span
                    className="bg-accent h-3 rounded-sm"
                    style={{ width: `calc(var(--spacing) * ${s})` }}
                  />
                </li>
              ))}
            </ul>
          </Section>

          <Section id="elevation" title="Elevation">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              {shadows.map((s) => (
                <div
                  key={s}
                  className={`bg-bg-2 border-line flex h-28 items-end rounded-lg border p-4 font-mono text-sm`}
                  style={{ boxShadow: `var(--${s})` }}
                >
                  {s}
                </div>
              ))}
            </div>
          </Section>

          <Section id="states" title="Interactive states">
            <div className="flex flex-wrap gap-4">
              <button className="bg-accent text-on-accent h-11 rounded-md px-5 text-sm font-medium transition-opacity hover:opacity-90 active:translate-y-px">
                Primary action
              </button>
              <button className="border-line hover:border-accent hover:text-accent h-11 rounded-md border px-5 text-sm font-medium transition-colors active:translate-y-px">
                Secondary action
              </button>
              <button
                disabled
                className="border-line text-muted h-11 cursor-not-allowed rounded-md border px-5 text-sm font-medium opacity-60"
              >
                Disabled
              </button>
            </div>
            <p className="text-muted mt-4 text-sm">
              Tab through these to check the keyboard focus ring.
            </p>
            <pre className="bg-code border-line mt-8 overflow-x-auto rounded-md border p-4 font-mono text-sm">
              <code>{`const role = "Software Engineer & Full Stack Developer";`}</code>
            </pre>
          </Section>

          <Section id="breakpoints" title="Breakpoints">
            <p className="text-muted max-w-prose">
              Mobile-first. The current viewport is{" "}
              <span className="font-mono">
                <span className="sm:hidden">base</span>
                <span className="hidden sm:inline md:hidden">sm</span>
                <span className="hidden md:inline lg:hidden">md</span>
                <span className="hidden lg:inline xl:hidden">lg</span>
                <span className="hidden xl:inline 2xl:hidden">xl</span>
                <span className="hidden 2xl:inline">2xl</span>
              </span>
              .
            </p>
            <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-2 font-mono text-sm">
              {breakpoints.map(([n, w]) => (
                <li key={n}>
                  {n} <span className="text-muted">{w}</span>
                </li>
              ))}
            </ul>
          </Section>

          <footer className="border-line text-muted border-t py-8 text-sm">
            Momen Tarek · Phase 0 foundation
          </footer>
        </Container>
      </main>
    </ThemeProvider>
  );
}
