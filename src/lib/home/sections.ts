import { z } from "zod";
import type { FieldSpec, SectionSpec } from "@/lib/admin/fields";

/**
 * The Home page is an ordered list of typed sections. Each section has its own validated content shape:
 * plain text, numbers, toggles, safe links and project picks. There is deliberately no free-form HTML.
 */
export const HOME_SECTION_KEYS = [
  "hero",
  "about",
  "projects",
  "skills",
  "experience",
  "education",
  "certificates",
  "resume",
  "contact",
  "subscriber",
] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];
export const isHomeSectionKey = (k: unknown): k is HomeSectionKey =>
  typeof k === "string" && (HOME_SECTION_KEYS as readonly string[]).includes(k);

/** Internal paths ("/projects") or https links only. Blocks javascript:, data:, protocol-relative and http links. */
export function isSafeHref(v: string): boolean {
  return /^\/(?!\/)[A-Za-z0-9\-._~/?=&#%]*$/.test(v) || /^https:\/\/[^\s<>"']+$/.test(v);
}
export const isExternalHref = (v: string) => v.startsWith("https://");

const heading = z
  .string()
  .trim()
  .min(1, "Add a heading")
  .max(80, "Keep it under 80 characters");
const label = z
  .string()
  .trim()
  .min(1, "Add button text")
  .max(40, "Keep it under 40 characters");
const href = z
  .string()
  .trim()
  .min(1, "Add a link")
  .max(200)
  .refine(isSafeHref, "Use a path like /projects or a full https:// link");
const projectId = z
  .string()
  .regex(/^([a-f0-9]{24}|seed:[a-z0-9-]+)$/i, "Invalid project");

export const contentSchemas = {
  hero: z.object({
    primaryLabel: label,
    primaryHref: href,
    secondaryLabel: label,
    secondaryHref: href,
    tertiaryLabel: label,
    tertiaryHref: href,
    showTerminal: z.boolean(),
    showUniverse: z.boolean().default(true),
  }),
  about: z.object({
    heading,
    showLocation: z.boolean(),
    showEducation: z.boolean(),
    showFocus: z.boolean(),
    ctaLabel: label,
    ctaHref: href,
  }),
  projects: z
    .object({
      heading,
      mode: z.enum(["featured", "selected"]),
      limit: z
        .number({ error: "Enter a whole number" })
        .int("Enter a whole number")
        .min(1, "Show at least 1")
        .max(6, "Show at most 6"),
      projectIds: z.array(projectId).max(6, "Pick at most 6 projects"),
      ctaLabel: label,
    })
    .refine((c) => c.mode !== "selected" || c.projectIds.length > 0, {
      message: "Pick at least one project, or switch to featured projects",
      path: ["projectIds"],
    }),
  skills: z.object({ heading, description: z.string().trim().max(200).optional() }),
  experience: z.object({
    heading,
    limit: z
      .number({ error: "Enter a whole number" })
      .int("Enter a whole number")
      .min(1, "Show at least 1")
      .max(10, "Show at most 10"),
    ctaLabel: label,
  }),
  education: z.object({ heading }),
  certificates: z.object({ heading }),
  resume: z.object({ heading, viewLabel: label, downloadLabel: label }),
  contact: z.object({
    heading,
    text: z.string().trim().max(200).optional(),
    buttonLabel: label,
    buttonHref: href,
  }),
  subscriber: z.object({
    heading,
    text: z.string().trim().max(200).optional(),
    buttonLabel: label,
  }),
} as const;

export type HomeContent = { [K in HomeSectionKey]: z.infer<(typeof contentSchemas)[K]> };

export const sectionMeta: Record<
  HomeSectionKey,
  { title: string; description: string; lockedVisible?: boolean }
> = {
  hero: {
    title: "Hero",
    description: "Opening block: your name, title, statement and three buttons.",
    lockedVisible: true,
  },
  about: {
    title: "About",
    description: "A short summary with location, education and focus.",
  },
  projects: {
    title: "Selected projects",
    description: "Featured projects, or ones you hand-pick.",
  },
  skills: { title: "Skills", description: "Your skills grouped by category." },
  experience: { title: "Experience", description: "Your most recent roles." },
  education: { title: "Education", description: "Degrees and schools." },
  certificates: { title: "Certificates", description: "Courses and certifications." },
  resume: {
    title: "Resume call to action",
    description: "Buttons to view and download your resume.",
  },
  contact: {
    title: "Contact call to action",
    description: "An invitation to get in touch.",
  },
  subscriber: {
    title: "Subscribe box",
    description: "A small email sign-up for new project and role updates.",
  },
};

export type HomeSection = {
  [K in HomeSectionKey]: {
    key: K;
    title: string;
    visible: boolean;
    order: number;
    content: HomeContent[K];
  };
}[HomeSectionKey];

type Default<K extends HomeSectionKey> = {
  visible: boolean;
  order: number;
  content: HomeContent[K];
};
export const defaultSections: { [K in HomeSectionKey]: Default<K> } = {
  hero: {
    visible: true,
    order: 1,
    content: {
      primaryLabel: "Explore my work",
      primaryHref: "/projects",
      secondaryLabel: "View resume",
      secondaryHref: "/resume",
      tertiaryLabel: "Let's talk",
      tertiaryHref: "/contact",
      showTerminal: true,
      showUniverse: true,
    },
  },
  about: {
    visible: true,
    order: 2,
    content: {
      heading: "About",
      showLocation: true,
      showEducation: true,
      showFocus: true,
      ctaLabel: "Read full profile",
      ctaHref: "/about",
    },
  },
  projects: {
    visible: true,
    order: 3,
    content: {
      heading: "Selected projects",
      mode: "featured",
      limit: 3,
      projectIds: [],
      ctaLabel: "All projects",
    },
  },
  skills: {
    visible: true,
    order: 4,
    content: {
      heading: "Skills",
      description: "The languages, frameworks and tools I work with.",
    },
  },
  experience: {
    visible: true,
    order: 5,
    content: { heading: "Experience", limit: 5, ctaLabel: "Full timeline" },
  },
  education: { visible: true, order: 6, content: { heading: "Education" } },
  certificates: { visible: true, order: 7, content: { heading: "Certificates" } },
  resume: {
    visible: true,
    order: 8,
    content: {
      heading: "Want the complete technical profile?",
      viewLabel: "View resume",
      downloadLabel: "Download CV",
    },
  },
  contact: {
    visible: true,
    order: 9,
    content: {
      heading: "Have a project or role in mind?",
      text: "Send a message and I'll reply by email.",
      buttonLabel: "Get in touch",
      buttonHref: "/contact",
    },
  },
  subscriber: {
    visible: true,
    order: 10,
    content: {
      heading: "Want to know when I ship something new?",
      text: "Get one email when I publish a new project or role. Confirm by email, unsubscribe any time.",
      buttonLabel: "Notify me",
    },
  },
};

export type StoredSection = {
  key: string;
  visible?: boolean;
  order?: number;
  content?: unknown;
};

/**
 * Combines stored sections with the defaults so the page can never break:
 * a missing section uses its default, invalid stored content falls back to the default content,
 * the hero is always visible, and unknown keys are ignored.
 */
export function mergeSections(
  stored: StoredSection[],
  onInvalid?: (key: HomeSectionKey) => void,
): HomeSection[] {
  const merged = HOME_SECTION_KEYS.map((key, i) => {
    const doc = stored.find((s) => s.key === key);
    const def = defaultSections[key];
    let content: unknown = def.content;
    if (doc?.content && typeof doc.content === "object") {
      const parsed = contentSchemas[key].safeParse({
        ...def.content,
        ...(doc.content as object),
      });
      if (parsed.success) content = parsed.data;
      else onInvalid?.(key);
    }
    const visible = sectionMeta[key].lockedVisible
      ? true
      : typeof doc?.visible === "boolean"
        ? doc.visible
        : def.visible;
    const order =
      typeof doc?.order === "number" && Number.isFinite(doc.order)
        ? doc.order
        : def.order;
    return {
      key,
      title: sectionMeta[key].title,
      visible,
      order,
      content,
      tie: i,
    } as HomeSection & { tie: number };
  });
  return merged
    .sort((a, b) => a.order - b.order || a.tie - b.tie)
    .map(({ tie: _t, ...s }) => {
      void _t;
      return s as HomeSection;
    });
}

const f = (
  name: string,
  label: string,
  kind: FieldSpec["kind"],
  extra: Partial<FieldSpec> = {},
): FieldSpec => ({ name, label, kind, ...extra });
const link = (prefix: string, title: string): FieldSpec[] => [
  f(`${prefix}Label`, `${title} text`, "text", { required: true, half: true }),
  f(`${prefix}Href`, `${title} link`, "text", {
    required: true,
    half: true,
    placeholder: "/projects or https://…",
    hint: "A path on this site or a full https:// link.",
  }),
];

export const homeFieldSections: Record<HomeSectionKey, SectionSpec[]> = {
  hero: [
    {
      title: "Buttons",
      description: "Your name, title and statement are edited in Site settings.",
      fields: [
        ...link("primary", "Main button"),
        ...link("secondary", "Second button"),
        ...link("tertiary", "Third button"),
      ],
    },
    {
      title: "Display",
      fields: [
        f("showTerminal", "Show the terminal card next to the hero text", "checkbox"),
        f("showUniverse", "Show the 3D skill globe (your skills, colored by category) next to the hero text (replaces the terminal card)", "checkbox"),
      ],
    },
  ],
  about: [
    {
      title: "About",
      description: "The summary text comes from your bio in Site settings.",
      fields: [
        f("heading", "Heading", "text", { required: true }),
        f("showLocation", "Show location", "checkbox", { half: true }),
        f("showEducation", "Show education", "checkbox", { half: true }),
        f("showFocus", "Show focus areas", "checkbox", { half: true }),
        ...link("cta", "Link"),
      ],
    },
  ],
  projects: [
    {
      title: "Selected projects",
      fields: [
        f("heading", "Heading", "text", { required: true }),
        f("mode", "Which projects to show", "select", {
          options: [
            { value: "featured", label: "Projects marked as featured" },
            { value: "selected", label: "Projects I pick below" },
          ],
        }),
        f("limit", "How many featured projects", "number", {
          half: true,
          hint: "1 to 6. Used for featured mode.",
        }),
        f("projectIds", "Picked projects", "projectList", {
          hint: "Used in “I pick” mode. Up to 6, in display order.",
        }),
        f("ctaLabel", "“All projects” button text", "text", {
          required: true,
          half: true,
        }),
      ],
    },
  ],
  skills: [
    {
      title: "Skills",
      fields: [
        f("heading", "Heading", "text", { required: true }),
        f("description", "Intro line", "text"),
      ],
    },
  ],
  experience: [
    {
      title: "Experience",
      fields: [
        f("heading", "Heading", "text", { required: true }),
        f("limit", "How many roles to show", "number", {
          half: true,
          hint: "1 to 10, most recent first as ordered in Experience.",
        }),
        f("ctaLabel", "“Full timeline” button text", "text", {
          required: true,
          half: true,
        }),
      ],
    },
  ],
  education: [
    { title: "Education", fields: [f("heading", "Heading", "text", { required: true })] },
  ],
  certificates: [
    {
      title: "Certificates",
      fields: [f("heading", "Heading", "text", { required: true })],
    },
  ],
  resume: [
    {
      title: "Resume call to action",
      fields: [
        f("heading", "Heading", "text", { required: true }),
        f("viewLabel", "View button text", "text", { required: true, half: true }),
        f("downloadLabel", "Download button text", "text", {
          required: true,
          half: true,
        }),
      ],
    },
  ],
  contact: [
    {
      title: "Contact call to action",
      fields: [
        f("heading", "Heading", "text", { required: true }),
        f("text", "Supporting text", "text"),
        ...link("button", "Button"),
      ],
    },
  ],
  subscriber: [
    {
      title: "Subscribe box",
      description:
        "Visitors confirm by email before they are added. Turn the section off to hide the form.",
      fields: [
        f("heading", "Heading", "text", { required: true }),
        f("text", "Supporting text", "text"),
        f("buttonLabel", "Button text", "text", { required: true, half: true }),
      ],
    },
  ],
};
