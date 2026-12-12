/** Client-safe field specs. They drive BOTH the rendered forms and the server-side FormData parsing. */

export type FieldKind =
  | "select"
  | "projectList"
  | "media"
  | "mediaList"
  | "text"
  | "textarea"
  | "lines"
  | "date"
  | "url"
  | "email"
  | "number"
  | "checkbox"
  | "pairs";

export type FieldSpec = {
  name: string;
  label: string;
  kind: FieldKind;
  hint?: string;
  placeholder?: string;
  required?: boolean;
  rows?: number;
  list?: string; // datalist id (suggestions) for text fields
  pairKeys?: [string, string]; // for kind "pairs": "A | B" per line
  autoComplete?: string;
  half?: boolean; // render at half width on wide screens
  options?: { value: string; label: string }[]; // for kind "select"
};

export type SectionSpec = { title: string; description?: string; fields: FieldSpec[] };

export type EntityKey =
  "project" | "experience" | "skill" | "education" | "certificate" | "settings";

const f = (
  name: string,
  label: string,
  kind: FieldKind,
  extra: Partial<FieldSpec> = {},
): FieldSpec => ({
  name,
  label,
  kind,
  ...extra,
});

export const projectSections: SectionSpec[] = [
  {
    title: "Basics",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("slug", "URL slug", "text", {
        hint: "Leave blank to generate from the title. Changing it later changes the project's public URL.",
        half: true,
      }),
      f("category", "Category", "text", {
        required: true,
        hint: "For example: Full-stack web app",
        half: true,
      }),
      f("shortDescription", "Short description", "textarea", {
        required: true,
        rows: 2,
        hint: "Shown on cards, max 300 characters.",
      }),
      f("featured", "Featured on the home page", "checkbox", { half: true }),
      f("published", "Published (visible to the public)", "checkbox", { half: true }),
      f("notifySubscribers", "Notify subscribers about this publication", "checkbox", {
        hint: "Emails confirmed subscribers once (off by default). Only sent while the item is public.",
      }),
    ],
  },
  {
    title: "Case study",
    description: "Empty sections are hidden on the public page.",
    fields: [
      f("overview", "Overview", "textarea", { rows: 4 }),
      f("problem", "Problem", "textarea", { rows: 3 }),
      f("solution", "Solution", "textarea", { rows: 3 }),
      f("role", "My role", "textarea", { rows: 2 }),
      f("architecture", "Architecture", "textarea", { rows: 3 }),
      f("features", "Key features", "lines", { hint: "One per line.", rows: 5 }),
      f("challenges", "Technical challenges", "lines", {
        hint: "One per line.",
        rows: 4,
      }),
      f("technicalDecisions", "Technical decisions", "lines", {
        hint: "One per line.",
        rows: 4,
      }),
      f("outcome", "Outcome", "textarea", { rows: 3 }),
    ],
  },
  {
    title: "Details and links",
    fields: [
      f("heroMedia", "Hero image", "media", {
        hint: "Shown on the project card and at the top of the case study.",
      }),
      f("gallery", "Gallery", "mediaList", {
        hint: "Screenshots and diagrams, in display order.",
      }),
      f("techStack", "Tech stack", "lines", {
        hint: "One technology per line.",
        rows: 5,
      }),
      f("startDate", "Start date", "date", { half: true }),
      f("endDate", "End date", "date", { half: true }),
      f("githubUrl", "GitHub URL", "url", {
        placeholder: "https://github.com/…",
        half: true,
      }),
      f("liveUrl", "Live URL", "url", { placeholder: "https://…", half: true }),
      f("demoVideoUrl", "Demo video URL", "url", { placeholder: "https://…" }),
    ],
  },
];

export const experienceSections: SectionSpec[] = [
  {
    title: "Role",
    fields: [
      f("company", "Company", "text", { required: true, half: true }),
      f("role", "Role", "text", { required: true, half: true }),
      f("startDate", "Start date", "date", { required: true, half: true }),
      f("endDate", "End date", "date", {
        half: true,
        hint: "Leave blank if this is your current role.",
      }),
      f("current", "I currently work here", "checkbox", { half: true }),
      f("visible", "Visible on the public site", "checkbox", { half: true }),
      f("notifySubscribers", "Notify subscribers about this publication", "checkbox", {
        hint: "Emails confirmed subscribers once (off by default). Only sent while the item is public.",
      }),
    ],
  },
  {
    title: "Details",
    fields: [
      f("summary", "Summary", "textarea", { rows: 3 }),
      f("bullets", "Responsibilities and achievements", "lines", {
        hint: "One per line, up to 10.",
        rows: 6,
      }),
      f("technologies", "Technologies", "lines", { hint: "One per line.", rows: 4 }),
    ],
  },
];

export const skillSections: SectionSpec[] = [
  {
    title: "Skill",
    fields: [
      f("category", "Category", "text", {
        required: true,
        list: "categories",
        half: true,
        hint: "Pick an existing category or type a new one.",
      }),
      f("name", "Name", "text", { required: true, half: true }),
      f("icon", "Icon", "text", {
        half: true,
        hint: "Empty = automatic. Or type a name (docker, database, cube, api…), paste a Cloudinary image link for your own logo, or none to hide.",
      }),
      f("levelLabel", "Level label", "text", {
        half: true,
        hint: "Shown under the name, like “Daily use” or “Learning”. No percentages.",
      }),
      f("visible", "Visible on the public site", "checkbox"),
    ],
  },
];

export const educationSections: SectionSpec[] = [
  {
    title: "Education",
    fields: [
      f("school", "School", "text", { required: true, half: true }),
      f("degree", "Degree", "text", { required: true, half: true }),
      f("startYear", "Start year", "number", { required: true, half: true }),
      f("endYear", "End year", "number", { required: true, half: true }),
      f("grade", "Grade", "text", { half: true, placeholder: "CGPA 3.5 (B+)" }),
      f("visible", "Visible on the public site", "checkbox", { half: true }),
    ],
  },
  {
    title: "Image",
    fields: [
      f("logo", "School logo or photo", "media", {
        hint: "Shown beside the degree. A square logo works best.",
      }),
    ],
  },
];

export const certificateSections: SectionSpec[] = [
  {
    title: "Certificate",
    fields: [
      f("title", "Title", "text", { required: true }),
      f("issuer", "Issuer", "text", { required: true, half: true }),
      f("issuedAt", "Issue date", "date", { half: true }),
      f("verifyUrl", "Verification URL", "url", { placeholder: "https://…" }),
      f("visible", "Visible on the public site", "checkbox"),
    ],
  },
  {
    title: "Certificate page details",
    fields: [
      f("image", "Certificate image", "media", {
        hint: "A picture or scan of the certificate. Shown on the Certificates page and in the lists.",
      }),
      f("credentialId", "Credential ID", "text", { half: true, hint: "Optional." }),
      f("skills", "Skills covered", "lines", { hint: "One per line. Optional.", rows: 4 }),
      f("description", "Description", "textarea", {
        rows: 4,
        hint: "What the course or program covered. Only facts you can stand behind.",
      }),
    ],
  },
];

export const settingsSections: SectionSpec[] = [
  {
    title: "Identity",
    fields: [
      f("name", "Display name", "text", { required: true, half: true }),
      f("fullName", "Full name", "text", { required: true, half: true }),
      f("primaryTitle", "Primary title", "text", { required: true, half: true }),
      f("secondaryTitle", "Secondary title", "text", { half: true }),
      f("location", "Location", "text", { required: true, half: true }),
      f("profileImage", "Profile photo", "media", {
        hint: "Shown in the About section and on the About page. A portrait (about 4:5) with your face near the center works best; it is cropped automatically.",
      }),
    ],
  },
  {
    title: "Home hero and bio",
    fields: [
      f("positioning", "Hero text", "textarea", {
        required: true,
        rows: 3,
        hint: "The sentence under your title on the home page.",
      }),
      f("shortBio", "Short bio", "textarea", { required: true, rows: 3 }),
      f("longBio", "Long bio", "textarea", {
        rows: 6,
        hint: "Shown on the About page. Falls back to the short bio.",
      }),
      f("objective", "Objective", "textarea", { rows: 2 }),
    ],
  },
  {
    title: "Contact and links",
    fields: [
      f("email", "Email", "email", { required: true, half: true, autoComplete: "email" }),
      f("phone", "Phone", "text", { half: true }),
      f("githubUrl", "GitHub URL", "url", { half: true }),
      f("linkedinUrl", "LinkedIn URL", "url", { half: true }),
      f("whatsappUrl", "WhatsApp URL", "url", { half: true }),
    ],
  },
  {
    title: "Profile lists",
    fields: [
      f("focus", "Focus areas", "lines", { hint: "One per line.", rows: 6 }),
      f("spokenLanguages", "Spoken languages", "pairs", {
        pairKeys: ["name", "level"],
        hint: "One per line as: Language | Level",
        rows: 3,
      }),
      f("softSkills", "Strengths", "lines", { hint: "One per line.", rows: 4 }),
      f("community", "Community roles", "pairs", {
        pairKeys: ["role", "org"],
        hint: "One per line as: Role | Organization",
        rows: 3,
      }),
    ],
  },
  {
    title: "SEO",
    fields: [
      f("seoTitle", "Home page title", "text", {
        hint: "Leave blank to use “Name — Title”.",
      }),
      f("seoDescription", "Meta description", "textarea", {
        rows: 2,
        hint: "Around 155 characters.",
      }),
    ],
  },
];

export const sectionsByEntity: Record<EntityKey, SectionSpec[]> = {
  project: projectSections,
  experience: experienceSections,
  skill: skillSections,
  education: educationSections,
  certificate: certificateSections,
  settings: settingsSections,
};

export const allFields = (key: EntityKey): FieldSpec[] =>
  sectionsByEntity[key].flatMap((s) => s.fields);

/** A form-only control: it is read by the save action but is not stored on the item. */
export const NOTIFY_FIELD = "notifySubscribers";
