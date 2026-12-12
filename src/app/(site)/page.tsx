import type { Metadata } from "next";
import { JsonLd } from "@/components/ui/json-ld";
import { HomeSectionView } from "@/components/home/home-sections";
import { pageMetadata } from "@/lib/seo";
import { siteConfig } from "@/config/site";
import { transformUrl } from "@/lib/media/urls";
import { resolveMedia } from "@/services/media";
import { getSiteSettings, getVisibleHomeSections } from "@/services";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  const og = s.ogImage ? (await resolveMedia([s.ogImage])).get(s.ogImage) : undefined;
  return pageMetadata({
    title: s.seoTitle ?? `${s.name} — ${s.primaryTitle}`,
    absoluteTitle: true,
    description: s.seoDescription ?? siteConfig.description,
    path: "/",
    ...(og && {
      image: {
        url: transformUrl(og.url, "f_auto,q_auto,c_fill,w_1200,h_630"),
        width: 1200,
        height: 630,
        alt: og.alt,
      },
    }),
  });
}

export default async function HomePage() {
  const [s, sections] = await Promise.all([getSiteSettings(), getVisibleHomeSections()]);
  const sameAs = [s.githubUrl, s.linkedinUrl].filter(Boolean);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: s.fullName,
          jobTitle: s.primaryTitle,
          url: siteConfig.url,
          sameAs,
        }}
      />
      {sections.map((section) => (
        <HomeSectionView key={section.key} section={section} />
      ))}
    </>
  );
}
