import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProjectCard } from "@/components/sections/project-card";
import { ResponsiveImage } from "@/components/ui/responsive-image";
import { JsonLd } from "@/components/ui/json-ld";
import { siteConfig } from "@/config/site";
import { pageMetadata } from "@/lib/seo";
import { transformUrl } from "@/lib/media/urls";
import { getProject, getProjects, getRelatedProjects, getSiteSettings } from "@/services";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getProjects()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProject(slug);
  if (!p) return {};
  return pageMetadata({
    title: p.title,
    description: p.shortDescription,
    path: `/projects/${p.slug}`,
    type: "article",
    ...(p.hero && {
      image: {
        url: transformUrl(p.hero.url, "f_auto,q_auto,c_fill,w_1200,h_630"),
        width: 1200,
        height: 630,
        alt: p.hero.alt,
      },
    }),
  });
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4 py-10 md:grid-cols-[12rem_1fr]">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="max-w-prose space-y-3">{children}</div>
    </section>
  );
}

const List = ({ items }: { items: string[] }) => (
  <ul className="list-disc space-y-2 pl-5">
    {items.map((i) => (
      <li key={i}>{i}</li>
    ))}
  </ul>
);

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const p = await getProject(slug);
  if (!p) notFound();
  const related = await getRelatedProjects(p.slug);
  type ProjectLink = { label: string; url: string; track?: string };
  const links = [
    p.liveUrl && { label: "Live demo", url: p.liveUrl, track: "project_live_click" },
    p.githubUrl && {
      label: "Source code",
      url: p.githubUrl,
      track: "project_github_click",
    },
    p.demoVideoUrl && { label: "Demo video", url: p.demoVideoUrl },
  ].filter((l): l is ProjectLink => Boolean(l));

  const settings = await getSiteSettings();
  const url = `${siteConfig.url}/projects/${p.slug}`;
  return (
    <Container className="py-16">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CreativeWork",
              name: p.title,
              description: p.shortDescription,
              url,
              ...(p.hero && {
                image: transformUrl(p.hero.url, "f_auto,q_auto,c_fill,w_1200,h_630"),
              }),
              ...(p.techStack.length > 0 && { keywords: p.techStack.join(", ") }),
              author: { "@type": "Person", name: settings.fullName, url: siteConfig.url },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: "Projects",
                  item: `${siteConfig.url}/projects`,
                },
                { "@type": "ListItem", position: 2, name: p.title, item: url },
              ],
            },
          ],
        }}
      />
      <Link
        href="/projects"
        className="text-muted hover:text-accent -my-2 inline-block py-2 font-mono text-sm"
      >
        ← All projects
      </Link>
      <header className="mt-8 max-w-4xl">
        <p className="text-accent font-mono text-sm">{p.category}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl">
          {p.title}
        </h1>
        <p className="text-muted mt-4 text-lg">{p.shortDescription}</p>
        {p.techStack.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Technologies">
            {p.techStack.map((t) => (
              <li key={t}>
                <Badge>{t}</Badge>
              </li>
            ))}
          </ul>
        )}
        {links.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-3">
            {links.map((l, i) => (
              <Button
                key={l.url}
                href={l.url}
                external
                data={l.track ? { track: l.track, "track-project": p.slug } : undefined}
                variant={i === 0 ? "primary" : "secondary"}
              >
                {l.label}
              </Button>
            ))}
          </div>
        )}
      </header>

      {p.hero && (
        <figure className="mt-10 max-w-lg">
          <ResponsiveImage
            asset={p.hero}
            priority
            sizes="(min-width: 1152px) 1152px, 100vw"
            className="border-line w-full rounded-lg border"
          />
          {p.hero.caption && (
            <figcaption className="text-muted mt-2 text-sm">{p.hero.caption}</figcaption>
          )}
        </figure>
      )}

      <div className="divide-line border-line mt-12 divide-y border-t">
        {p.overview && (
          <Block title="Overview">
            <p>{p.overview}</p>
          </Block>
        )}
        {p.problem && (
          <Block title="Problem">
            <p>{p.problem}</p>
          </Block>
        )}
        {p.solution && (
          <Block title="Solution">
            <p>{p.solution}</p>
          </Block>
        )}
        {p.role && (
          <Block title="My role">
            <p>{p.role}</p>
          </Block>
        )}
        {p.architecture && (
          <Block title="Architecture">
            <p>{p.architecture}</p>
          </Block>
        )}
        {p.features && p.features.length > 0 && (
          <Block title="Key features">
            <List items={p.features} />
          </Block>
        )}
        {p.challenges && p.challenges.length > 0 && (
          <Block title="Technical challenges">
            <List items={p.challenges} />
          </Block>
        )}
        {p.technicalDecisions && p.technicalDecisions.length > 0 && (
          <Block title="Technical decisions">
            <List items={p.technicalDecisions} />
          </Block>
        )}
        {p.outcome && (
          <Block title="Outcome">
            <p>{p.outcome}</p>
          </Block>
        )}
      </div>

      {p.images.length > 0 && (
        <section aria-labelledby="gallery" className="border-line mt-12 border-t pt-12">
          <h2 id="gallery" className="text-2xl font-semibold tracking-tight">
            Gallery
          </h2>
          <ul className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {p.images.map((img) => (
              <li key={img.id}>
                <figure>
                  <a
                    href={img.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    <ResponsiveImage
                      asset={img}
                      sizes="(min-width: 640px) 50vw, 100vw"
                      className="border-line w-full rounded-lg border"
                    />
                    <span className="sr-only">Open full size in a new tab</span>
                  </a>
                  {img.caption && (
                    <figcaption className="text-muted mt-2 text-sm">
                      {img.caption}
                    </figcaption>
                  )}
                </figure>
              </li>
            ))}
          </ul>
        </section>
      )}

      {related.length > 0 && (
        <section aria-labelledby="related" className="border-line mt-16 border-t pt-12">
          <h2 id="related" className="text-2xl font-semibold tracking-tight">
            More projects
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <ProjectCard key={r.id} project={r} />
            ))}
          </div>
        </section>
      )}
    </Container>
  );
}
