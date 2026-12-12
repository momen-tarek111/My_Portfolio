import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Container } from "@/components/layout/container";
import { SkillsSection } from "@/components/sections/skills-section";
import {
  CertificatesSection,
  EducationSection,
} from "@/components/sections/education-certificates";
import { ProfilePhoto } from "@/components/ui/profile-photo";
import { SocialLinks } from "@/components/ui/social-links";
import { SectionHeader } from "@/components/ui/section-header";
import { ContactCta, ResumeCta } from "@/components/sections/cta-sections";
import {
  getCertificates,
  getEducation,
  getProfileImage,
  getSiteSettings,
  getSkillGroups,
} from "@/services";

export const revalidate = 60;

export const metadata: Metadata = pageMetadata({
  title: "About",
  description: "About Momen Tarek: background, education, skills and certificates.",
  path: "/about",
});

export default async function AboutPage() {
  const [s, skills, education, certificates, photo] = await Promise.all([
    getSiteSettings(),
    getSkillGroups(),
    getEducation(),
    getCertificates(),
    getProfileImage(),
  ]);
  return (
    <Container className="space-y-20 py-16">
      <div
        className={
          photo ? "grid grid-cols-1 items-start gap-10 lg:grid-cols-[1fr_17rem] lg:gap-16" : undefined
        }
      >
        <div className={photo ? undefined : "max-w-prose"}>
          <div className="max-w-prose">
            <h1 className="text-3xl font-semibold tracking-tight">About</h1>
            <p className="mt-6 text-lg">{s.longBio ?? s.shortBio}</p>
            {s.focus.length > 0 && (
              <p className="text-muted mt-4">I focus on {s.focus.join(", ")}.</p>
            )}
            {s.objective && <p className="text-muted mt-4">{s.objective}</p>}
          </div>
          <SocialLinks
            githubUrl={s.githubUrl}
            linkedinUrl={s.linkedinUrl}
            whatsappUrl={s.whatsappUrl}
            email={s.email}
            className="mt-8 max-w-xl"
          />
        </div>
        {photo && (
          <ProfilePhoto asset={photo} fallbackAlt={s.fullName} priority className="max-lg:order-first" />
        )}
      </div>

      <SkillsSection groups={skills} />

      <div className="grid grid-cols-1 gap-16 lg:grid-cols-2">
        <EducationSection items={education} />
        <CertificatesSection items={certificates} />
      </div>

      <div className="grid grid-cols-1 gap-16 lg:grid-cols-3">
        {s.spokenLanguages.length > 0 && (
          <section aria-labelledby="languages" className="space-y-4">
            <SectionHeader id="languages" title="Languages" />
            <ul className="space-y-2">
              {s.spokenLanguages.map((l) => (
                <li key={l.name}>
                  <span className="font-medium">{l.name}</span>{" "}
                  <span className="text-muted">{l.level}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {s.softSkills.length > 0 && (
          <section aria-labelledby="soft" className="space-y-4">
            <SectionHeader id="soft" title="Strengths" />
            <ul className="space-y-2">
              {s.softSkills.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
        )}
        {s.community.length > 0 && (
          <section aria-labelledby="community" className="space-y-4">
            <SectionHeader id="community" title="Community" />
            <ul className="space-y-2">
              {s.community.map((x) => (
                <li key={x.role}>
                  <span className="font-medium">{x.role}</span>{" "}
                  <span className="text-muted">{x.org}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <ResumeCta />
      <ContactCta />
    </Container>
  );
}
