import type { SiteSettingsInput } from "@/lib/validation/content";

// Verified facts only (docs/SPEC.md §3). The availability status is intentionally not set: you choose it at /admin/availability.
export const settingsSeed: SiteSettingsInput = {
  name: "Momen Tarek",
  fullName: "Momen Tarek Nagaty",
  primaryTitle: "Software Engineer & Full Stack Developer",
  positioning:
    "I build full-stack applications with .NET, Spring Boot, Node.js, React, Angular and Next.js, backed by SQL and NoSQL databases and AI-powered features.",
  email: "momen.tarek.ngaty@gmail.com",
  location: "Cairo, Egypt",
  githubUrl: "https://github.com/momen-tarek111",
  linkedinUrl: "https://www.linkedin.com/in/momen-tarek",
  shortBio:
    "Software engineer and full stack developer based in Cairo. I graduated from Ain Shams University with a Bachelor of Computer and Information Science and work across the backend and frontend of web applications.",
  focus: [
    ".NET / ASP.NET Core",
    "Spring Boot",
    "Node.js",
    "React",
    "Angular",
    "Next.js",
    "Databases",
    "AI-powered applications",
  ],
  spokenLanguages: [
    { name: "Arabic", level: "Native" },
    { name: "English", level: "Fluent in technical and professional communication" },
  ],
  softSkills: [
    "Leadership",
    "Teamwork",
    "Communication",
    "Problem solving",
    "Time management",
  ],
  community: [
    { role: "Vice Head and Instructor", org: "Support ASU Web Committee" },
    { role: "Member", org: "Support ASU Web Committee" },
  ],
};
