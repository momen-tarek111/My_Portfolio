import type { Metadata } from "next";

/**
 * One place that builds per-page metadata, so every page gets a canonical URL, matching Open Graph and Twitter tags
 * (Next does not copy a page's title into openGraph/twitter on its own) and never loses them when a page adds an image.
 */
export const SITE_NAME = "Momen Tarek";

/** The generated site card (src/app/opengraph-image.tsx). Pages that set their own openGraph object must reference it explicitly. */
export const DEFAULT_SOCIAL_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Momen Tarek: Software Engineer & Full Stack Developer",
};

export type PageMeta = {
  /** Page title without the site suffix ("Projects"); pass `absolute` for the home page's full title. */
  title: string;
  absoluteTitle?: boolean;
  description: string;
  /** Path such as "/projects" (resolved against metadataBase). */
  path: string;
  type?: "website" | "article";
  /** Optional page-specific social image; otherwise the generated site card (app/opengraph-image) is used. */
  image?: { url: string; width: number; height: number; alt: string };
};

export function pageMetadata(m: PageMeta): Metadata {
  const full = m.absoluteTitle ? m.title : `${m.title} — ${SITE_NAME}`;
  return {
    title: m.absoluteTitle ? { absolute: m.title } : m.title,
    description: m.description,
    alternates: { canonical: m.path },
    openGraph: {
      type: m.type ?? "website",
      siteName: SITE_NAME,
      title: full,
      description: m.description,
      url: m.path,
      images: [m.image ?? DEFAULT_SOCIAL_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: full,
      description: m.description,
      images: [(m.image ?? DEFAULT_SOCIAL_IMAGE).url],
    },
  };
}
