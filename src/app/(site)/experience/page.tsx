import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/layout/container";
import { ExperienceTimeline } from "@/components/sections/experience-timeline";
import { ContactCta } from "@/components/sections/cta-sections";
import { getExperience } from "@/services";

export const metadata: Metadata = pageMetadata({
  title: "Experience",
  description: "Professional experience of Momen Tarek as a Full Stack Developer.",
  path: "/experience",
});

export const revalidate = 60;

export default async function ExperiencePage() {
  const items = await getExperience();
  return (
    <Container className="space-y-16 py-16">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Experience</h1>
        <p className="text-muted mt-3 max-w-prose">
          Where I have worked as a full stack developer.
        </p>
      </div>
      <ExperienceTimeline items={items} headingLevel="h2" />
      <ContactCta />
    </Container>
  );
}
