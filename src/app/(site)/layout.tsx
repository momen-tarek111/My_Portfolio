import { SiteNav } from "@/components/layout/site-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { BootSequence } from "@/components/boot/boot-sequence";
import { Tracker } from "@/components/analytics/tracker";
import { CustomCursor } from "@/components/motion/custom-cursor";
import { TapFeedback } from "@/components/motion/tap-feedback";
import { MotionProvider } from "@/components/motion/motion-provider";
import { PageTransition } from "@/components/motion/page-transition";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { resolveAvailability } from "@/lib/availability";
import { getSiteSettings } from "@/services";

// Content comes from MongoDB; re-fetch at most once a minute. Phase 5 adds on-demand revalidation.
export const revalidate = 60;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSiteSettings();
  const availability = resolveAvailability(settings);
  return (
    <ThemeProvider>
      <MotionProvider>
        <ToastProvider>
          <BootSequence
            name={settings.name}
            title={settings.primaryTitle}
            status={availability?.label}
          />
          <CustomCursor />
          <TapFeedback />
          <Tracker />
          <SiteNav
            availability={
              availability && { label: availability.label, tone: availability.tone }
            }
          />
          <main id="main" className="pt-24">
            <PageTransition>{children}</PageTransition>
          </main>
          <SiteFooter />
        </ToastProvider>
      </MotionProvider>
    </ThemeProvider>
  );
}
