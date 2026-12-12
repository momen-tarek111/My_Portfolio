import { HeroVisual } from "@/components/three/hero-visual";
import { pickGlobeSkills } from "@/lib/skill-globe";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Button } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/section-header";
import {
  TerminalCard,
  TerminalLine,
  TerminalOutput,
} from "@/components/ui/terminal-card";
import { ProjectCard } from "@/components/sections/project-card";
import { SkillsSection } from "@/components/sections/skills-section";
import { ExperienceTimeline } from "@/components/sections/experience-timeline";
import {
  CertificatesSection,
  EducationSection,
} from "@/components/sections/education-certificates";
import { ContactCta, ResumeCta } from "@/components/sections/cta-sections";
import { GlitchText } from "@/components/motion/glitch-text";
import { Magnetic } from "@/components/motion/magnetic";
import { Reveal } from "@/components/motion/reveal";
import { StaggerContainer, StaggerItem } from "@/components/motion/stagger";
import { ProfilePhoto } from "@/components/ui/profile-photo";
import { SocialLinks } from "@/components/ui/social-links";
import { SubscribeSection } from "@/components/sections/subscribe-section";
import { AvailabilityBadge } from "@/components/ui/availability-badge";
import { resolveAvailability } from "@/lib/availability";
import { type HomeContent, type HomeSection, isExternalHref } from "@/lib/home/sections";
import {
  getCertificates,
  getEducation,
  getExperience,
  getFeaturedProjects,
  getProfileImage,
  getProjectsByIds,
  getSiteSettings,
  getSkillGroups,
} from "@/services";

const wrap = "py-12 md:py-14";

const Cta = ({
  label,
  href,
  variant,
  size = "lg",
}: {
  label: string;
  href: string;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
}) => (
  <Magnetic>
    <Button href={href} external={isExternalHref(href)} variant={variant} size={size}>
      {label}
    </Button>
  </Magnetic>
);

async function Hero({ c }: { c: HomeContent["hero"] }) {
  const s = await getSiteSettings();
  const globeSkills = c.showUniverse
    ? pickGlobeSkills(
        (await getSkillGroups()).map((g) => ({
          category: g.category,
          skills: g.skills.map((k) => k.name),
        })),
        26,
      )
    : [];
  return (
    <Container className="grid grid-cols-1 items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.2fr_1fr]">
      <div>
        <p className="text-muted font-mono text-sm">{s.location}</p>
        <h1 className="mt-4 text-4xl leading-[1.05] font-semibold tracking-tight">
          <GlitchText text={s.name}>{s.name}</GlitchText>
        </h1>
        <p className="text-accent mt-3 text-xl">{s.primaryTitle}</p>
        <p className="text-muted mt-6 max-w-prose text-lg">{s.positioning}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Cta label={c.primaryLabel} href={c.primaryHref} />
          <Cta label={c.secondaryLabel} href={c.secondaryHref} variant="secondary" />
          <Cta label={c.tertiaryLabel} href={c.tertiaryHref} variant="ghost" />
        </div>
        <AvailabilityBadge availability={resolveAvailability(s)} className="mt-6" />
      </div>
      {c.showUniverse ? (
        <HeroVisual skills={globeSkills} />
      ) : c.showTerminal && (
        <TerminalCard title="~/momen">
          <TerminalLine>whoami</TerminalLine>
          <TerminalOutput>{s.fullName}</TerminalOutput>
          {s.focus.length > 0 && (
            <>
              <TerminalLine>cat focus.txt</TerminalLine>
              <TerminalOutput>{s.focus.slice(0, 5).join("\n")}</TerminalOutput>
            </>
          )}
          <TerminalLine>pwd</TerminalLine>
          <TerminalOutput>{s.location}</TerminalOutput>
        </TerminalCard>
      )}
    </Container>
  );
}

async function About({ c }: { c: HomeContent["about"] }) {
  const [s, education, photo] = await Promise.all([
    getSiteSettings(),
    getEducation(),
    getProfileImage(),
  ]);
  const edu = education[0];
  const rows = [
    c.showLocation && { label: "Location", value: s.location },
    c.showEducation &&
      edu && {
        label: "Education",
        value: `${edu.degree}, ${edu.school} (${edu.startYear}–${edu.endYear})`,
      },
    c.showFocus && s.focus.length > 0 && { label: "Focus", value: s.focus.join(", ") },
  ].filter((r): r is { label: string; value: string } => Boolean(r));
  return (
    <Container className={`grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.2fr] ${wrap}`}>
      <div className="space-y-8">
        <SectionHeader id="about" title={c.heading} />
        {photo && <ProfilePhoto asset={photo} fallbackAlt={s.fullName} />}
      </div>
      <div className="space-y-5">
        <p className="max-w-prose text-lg">{s.shortBio}</p>
        {rows.length > 0 && (
          <dl className="border-line divide-line divide-y border-y text-sm">
            {rows.map((r) => (
              <div key={r.label} className="grid grid-cols-[7rem_1fr] gap-4 py-3">
                <dt className="text-muted">{r.label}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {isExternalHref(c.ctaHref) ? (
          <a
            href={c.ctaHref}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-accent inline-block font-medium underline underline-offset-4"
          >
            {c.ctaLabel}
          </a>
        ) : (
          <Link
            href={c.ctaHref}
            className="hover:text-accent inline-block font-medium underline underline-offset-4"
          >
            {c.ctaLabel}
          </Link>
        )}
        <SocialLinks
          githubUrl={s.githubUrl}
          linkedinUrl={s.linkedinUrl}
          whatsappUrl={s.whatsappUrl}
          email={s.email}
          className="pt-3"
        />
      </div>
    </Container>
  );
}

async function Projects({ c }: { c: HomeContent["projects"] }) {
  const projects =
    c.mode === "selected"
      ? await getProjectsByIds(c.projectIds)
      : await getFeaturedProjects(c.limit);
  if (projects.length === 0) return null; // an empty section would be a heading over nothing
  return (
    <Container className={`space-y-8 ${wrap}`}>
      <SectionHeader
        id="projects"
        title={c.heading}
        action={
          <Button href="/projects" variant="secondary" size="sm">
            {c.ctaLabel}
          </Button>
        }
      />
      <StaggerContainer className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => (
          <StaggerItem key={p.id}>
            <ProjectCard project={p} />
          </StaggerItem>
        ))}
      </StaggerContainer>
    </Container>
  );
}

async function Skills({ c }: { c: HomeContent["skills"] }) {
  const groups = await getSkillGroups();
  if (groups.length === 0) return null;
  return (
    <Container className={wrap}>
      <SkillsSection
        groups={groups}
        heading={c.heading}
        description={c.description ?? ""}
      />
    </Container>
  );
}

async function Experience({ c }: { c: HomeContent["experience"] }) {
  const items = (await getExperience()).slice(0, c.limit);
  if (items.length === 0) return null;
  return (
    <Container className={`space-y-8 ${wrap}`}>
      <SectionHeader
        id="experience"
        title={c.heading}
        action={
          <Button href="/experience" variant="secondary" size="sm">
            {c.ctaLabel}
          </Button>
        }
      />
      <ExperienceTimeline items={items} />
    </Container>
  );
}

async function Education({ c }: { c: HomeContent["education"] }) {
  const items = await getEducation();
  if (items.length === 0) return null;
  return (
    <Container className={wrap}>
      <EducationSection items={items} heading={c.heading} />
    </Container>
  );
}

async function Certificates({ c }: { c: HomeContent["certificates"] }) {
  const items = await getCertificates();
  if (items.length === 0) return null;
  return (
    <Container className={wrap}>
      <CertificatesSection items={items} heading={c.heading} />
    </Container>
  );
}

/** Renders one configured section. Adding a section type means one more case here. */
export function HomeSectionView({ section }: { section: HomeSection }) {
  const view = <SectionBody section={section} />;
  // The hero is the first thing seen and stays static; projects and experience stagger their own items.
  return section.key === "hero" ||
    section.key === "projects" ||
    section.key === "experience" ? (
    view
  ) : (
    <Reveal>{view}</Reveal>
  );
}

function SectionBody({ section }: { section: HomeSection }) {
  switch (section.key) {
    case "hero":
      return <Hero c={section.content} />;
    case "about":
      return <About c={section.content} />;
    case "projects":
      return <Projects c={section.content} />;
    case "skills":
      return <Skills c={section.content} />;
    case "experience":
      return <Experience c={section.content} />;
    case "education":
      return <Education c={section.content} />;
    case "certificates":
      return <Certificates c={section.content} />;
    case "resume":
      return (
        <Container className={wrap}>
          <ResumeCta content={section.content} />
        </Container>
      );
    case "contact":
      return (
        <Container className={wrap}>
          <ContactCta content={section.content} />
        </Container>
      );
    case "subscriber":
      return (
        <Container className={wrap}>
          <SubscribeSection content={section.content} />
        </Container>
      );
  }
}
