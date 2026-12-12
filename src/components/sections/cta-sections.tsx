import { Magnetic } from "@/components/motion/magnetic";
import { Button } from "@/components/ui/button";
import { defaultSections, isExternalHref, type HomeContent } from "@/lib/home/sections";
import { getCurrentResumeMeta } from "@/services/resume";

const pill =
  "border-line hover:border-accent hover:text-accent inline-flex h-11 items-center justify-center rounded-md border px-5 text-sm font-medium transition-colors active:translate-y-px";

/** Used on the home page (content from the builder) and on About (defaults). */
export async function ResumeCta({
  content = defaultSections.resume.content,
}: {
  content?: HomeContent["resume"];
}) {
  const resume = await getCurrentResumeMeta();
  return (
    <section
      aria-labelledby="resume-cta"
      className="border-line bg-bg-2 rounded-lg border p-8 md:p-12"
    >
      <h2 id="resume-cta" className="max-w-prose text-2xl font-semibold tracking-tight">
        {content.heading}
      </h2>
      <div className="mt-6 flex flex-wrap gap-3">
        <Magnetic>
          <Button href="/resume">{content.viewLabel}</Button>
        </Magnetic>
        {resume && (
          <a href="/resume/download" download className={pill}>
            {content.downloadLabel}
          </a>
        )}
      </div>
    </section>
  );
}

export function ContactCta({
  content = defaultSections.contact.content,
}: {
  content?: HomeContent["contact"];
}) {
  return (
    <section aria-labelledby="contact-cta" className="py-4">
      <h2 id="contact-cta" className="max-w-prose text-3xl font-semibold tracking-tight">
        {content.heading}
      </h2>
      {content.text && <p className="text-muted mt-3 max-w-prose">{content.text}</p>}
      <div className="mt-6">
        <Magnetic>
          <Button
            href={content.buttonHref}
            external={isExternalHref(content.buttonHref)}
            size="lg"
          >
            {content.buttonLabel}
          </Button>
        </Magnetic>
      </div>
    </section>
  );
}
