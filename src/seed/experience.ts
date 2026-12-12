import type { ExperienceInput } from "@/lib/validation/content";

// Roles and dates only; responsibilities stay empty until verified (spec §54).
export const experienceSeed: ExperienceInput[] = [
  {
    company: "Quantum Skillup",
    role: "Full Stack Developer",
    startDate: "2026-01-01",
    endDate: "2026-08-31",
    order: 1,
  },
  {
    company: "UE Technology",
    role: "Full Stack Developer",
    startDate: "2025-11-01",
    endDate: "2026-01-31",
    order: 2,
  },
];
