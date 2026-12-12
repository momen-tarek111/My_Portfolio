import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatBytes } from "@/lib/media/sniff";
import { getCurrentResumeMeta } from "@/services/resume";

export const revalidate = 60;

export const metadata: Metadata = pageMetadata({
  title: "Resume",
  description: "View or download the resume of Momen Tarek.",
  path: "/resume",
});

export default async function ResumePage() {
  const resume = await getCurrentResumeMeta();
  return (
    <Container className="py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Resume</h1>
          {resume && (
            <p className="text-muted mt-2 text-sm">PDF · {formatBytes(resume.size)}</p>
          )}
        </div>
        {resume && (
          <div className="flex flex-wrap gap-3">
            <Button href="/resume/view" external variant="secondary">
              Open in new tab
            </Button>
            <a
              href="/resume/download"
              download
              className="bg-accent text-on-accent inline-flex h-11 items-center justify-center rounded-md px-5 text-sm font-medium transition-opacity hover:opacity-90 active:translate-y-px"
            >
              Download CV
            </a>
          </div>
        )}
      </div>
      <div className="mt-10">
        {resume ? (
          <>
            <object
              data="/resume/view"
              type="application/pdf"
              className="border-line hidden h-[80dvh] w-full rounded-lg border md:block"
            >
              <p className="p-6">
                This browser can&apos;t show the PDF here. Use the buttons above to open
                or download it.
              </p>
            </object>
            <p className="text-muted md:hidden">
              Phone browsers don&apos;t embed PDFs reliably. Use “Open in new tab” or
              “Download CV” above.
            </p>
          </>
        ) : (
          <EmptyState
            title="Resume coming soon"
            description="The PDF isn't published yet. You can reach out by email and I'll send it over."
            action={<Button href="/contact">Contact me</Button>}
          />
        )}
      </div>
    </Container>
  );
}
