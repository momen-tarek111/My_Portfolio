import type { SkillInput } from "@/lib/validation/content";

const groups: Record<string, string[]> = {
  Languages: [
    "C",
    "C++",
    "C#",
    "Java",
    "JavaScript",
    "TypeScript",
    "Python",
    "Scala",
    "HTML",
    "CSS",
  ],
  Frameworks: [
    "ASP.NET",
    "Spring Boot",
    "Node.js",
    "React",
    "Angular",
    "Next.js",
    "Flask",
    "NestJS",
  ],
  Databases: ["MongoDB", "SQL Server", "MySQL", "PostgreSQL", "SQLite"],
  Tools: ["Git", "GitHub", "Docker", "Linux", "Figma", "Bootstrap", "Tailwind CSS"],
  Other: [
    "Data structures",
    "Algorithms",
    "OOP",
    "APIs",
    "Automation",
    "Zoho development",
    "Entity Framework",
    "Prisma ORM",
  ],
};

// Global order keeps category order, then item order, stable.
export const skillsSeed: SkillInput[] = Object.entries(groups).flatMap(
  ([category, names], g) =>
    names.map((name, i) => ({ category, name, order: g * 100 + i })),
);
