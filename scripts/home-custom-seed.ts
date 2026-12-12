// Used only by scripts/home-e2e.py (MODE=custom): temporarily replaces src/seed/home.ts.
import { defaultSections, type StoredSection } from "@/lib/home/sections";

const d = defaultSections;
export const homeSectionsSeed: StoredSection[] = [
  {
    key: "hero",
    visible: true,
    order: 1,
    content: {
      ...d.hero.content,
      showTerminal: false,
      primaryLabel: "See what I built",
      primaryHref: "https://github.com/momen-tarek111",
      tertiaryLabel: "Say hello",
    },
  },
  {
    key: "projects",
    visible: true,
    order: 2,
    content: {
      ...d.projects.content,
      heading: "Things I have shipped",
      mode: "selected",
      projectIds: ["seed:yoom", "seed:musify"],
    },
  },
  { key: "about", visible: true, order: 3, content: d.about.content },
  { key: "contact", visible: true, order: 4, content: d.contact.content },
  { key: "resume", visible: true, order: 5, content: d.resume.content },
  {
    key: "experience",
    visible: true,
    order: 6,
    content: { ...d.experience.content, limit: 1 },
  },
  { key: "skills", visible: false, order: 7, content: d.skills.content },
  { key: "education", visible: false, order: 8, content: d.education.content },
  { key: "certificates", visible: true, order: 9, content: d.certificates.content },
];
