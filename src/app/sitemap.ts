import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { getProjects } from "@/services";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = [
    "",
    "/projects",
    "/experience",
    "/about",
    "/certificates",
    "/contact",
    "/resume",
    "/privacy",
  ];
  const projects = await getProjects();
  return [
    ...pages.map((p) => ({ url: `${siteConfig.url}${p}` })),
    ...projects.map((p) => ({ url: `${siteConfig.url}/projects/${p.slug}` })),
  ];
}
