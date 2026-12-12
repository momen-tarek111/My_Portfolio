import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { Container } from "@/components/layout/container";
import { SiteNav } from "@/components/layout/site-nav";
import { ToastProvider } from "@/components/ui/toast";
import { Showcase } from "./showcase";

export const metadata: Metadata = {
  title: "Component showcase",
  robots: { index: false, follow: false },
};

export default function ShowcasePage() {
  // Internal reference pages: not served in production unless SHOW_DEV_PAGES=true is set at build time.
  if (process.env.NODE_ENV === "production" && process.env.SHOW_DEV_PAGES !== "true")
    notFound();
  return (
    <ThemeProvider>
      <ToastProvider>
        <SiteNav />
        <main id="main" className="pt-28 pb-24">
          <Container>
            <div className="mb-16 max-w-prose">
              <p className="text-muted font-mono text-sm">showcase · phase 1</p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight">
                Core UI components
              </h1>
              <p className="text-muted mt-4">
                Every primitive the public site and admin will use, in one place. Tab
                through to check focus.
              </p>
            </div>
            <Showcase />
          </Container>
        </main>
      </ToastProvider>
    </ThemeProvider>
  );
}
