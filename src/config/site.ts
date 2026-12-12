export const siteConfig = {
  name: "Momen Tarek",
  title: "Software Engineer & Full Stack Developer",
  description:
    "Momen Tarek is a Software Engineer & Full Stack Developer based in Cairo, Egypt, building applications with .NET, Spring Boot, Node.js, React, Angular and Next.js.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
} as const;
