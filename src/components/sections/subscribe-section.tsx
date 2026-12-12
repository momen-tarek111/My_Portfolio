import { defaultSections, type HomeContent } from "@/lib/home/sections";
import { SubscribeForm } from "./subscribe-form";

/** Small, quiet sign-up module (no popup). Heading, text and button label come from the Home builder. */
export function SubscribeSection({
  content = defaultSections.subscriber.content,
}: {
  content?: HomeContent["subscriber"];
}) {
  return (
    <section
      aria-labelledby="subscribe"
      className="border-line grid grid-cols-1 gap-6 border-t pt-10 md:grid-cols-[1fr_1.1fr] md:items-end md:gap-12"
    >
      <div>
        <h2 id="subscribe" className="text-xl font-semibold tracking-tight">
          {content.heading}
        </h2>
        {content.text && <p className="text-muted mt-2 max-w-prose">{content.text}</p>}
      </div>
      <SubscribeForm buttonLabel={content.buttonLabel} />
    </section>
  );
}
