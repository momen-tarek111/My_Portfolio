import type { ProjectInput } from "@/lib/validation/content";

/** Titles and what they name only. Add overview, techStack, role, links… as they are verified (docs/CONTENT_TODO.md). */
export const projectsSeed: ProjectInput[] = [
  {
    slug: "quick-show",
    title: "Quick Show",
    category: "Full-stack web app",
    shortDescription: "A full-stack movie ticket booking platform.",
    featured: true,
    order: 1,
  },
  {
    slug: "crane-lift-planning",
    title: "Crane Lift Planning Management System",
    category: "Management system",
    shortDescription: "A management system for planning crane lifts.",
    featured: true,
    order: 2,
  },
  {
    slug: "oral-cancer-ai",
    title: "AI-Powered Oral Cancer Detection & Segmentation Platform",
    category: "AI platform",
    shortDescription: "A platform that uses AI to detect and segment oral cancer.",
    featured: true,
    order: 3,
  },
  {
    slug: "musify",
    title: "Musify",
    category: "Full-stack web app",
    shortDescription: "A full-stack music streaming platform.",
    order: 4,
  },
  {
    slug: "billing-management-system",
    title: "Billing Management System",
    category: "Management system",
    shortDescription: "A system for managing billing.",
    order: 5,
  },
  {
    slug: "yoom",
    title: "YOOM",
    category: "Web app",
    shortDescription: "A video conferencing platform.",
    order: 6,
  },
];
