import type { CertificateInput, EducationInput } from "@/lib/validation/content";

export const educationSeed: EducationInput[] = [
  {
    school: "Ain Shams University",
    degree: "Bachelor of Computer and Information Science",
    startYear: 2022,
    endYear: 2026,
    grade: "CGPA 3.5 (B+)",
    order: 1,
  },
];

export const certificatesSeed: CertificateInput[] = [
  {
    title: "Data Analysis Crash Course",
    issuer: "Orange Digital Center & Instant",
    order: 1,
  },
  { title: "Web Development using Angular", issuer: "ITI", order: 2 },
  { title: "Front-end Web Development Diploma", issuer: "SEF Academy", order: 3 },
];
