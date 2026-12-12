import Link from "next/link";
import { TiltCard } from "@/components/motion/tilt-card";
import { Badge } from "@/components/ui/badge";
import { ResponsiveImage } from "@/components/ui/responsive-image";
import type { Project } from "@/types/content";

export function ProjectCard({
  project,
  headingLevel: H = "h3",
}: {
  project: Project;
  /** h2 where the page has no section heading above the cards (e.g. /projects), h3 under a section's h2. */
  headingLevel?: "h2" | "h3";
}) {
  return (
    <TiltCard className="h-full min-w-0">
      <article
        data-cursor="project"
        className="border-line bg-code shadow-1 hover:border-accent hover:shadow-2 group relative flex h-full min-w-0 flex-col overflow-hidden rounded-lg border transition-[colors,box-shadow]"
      >
        <div className="border-line flex items-center gap-3 border-b px-4 py-2.5">
          <span aria-hidden className="flex gap-1.5">
            <i className="bg-muted/40 h-2.5 w-2.5 rounded-full" />
            <i className="bg-muted/40 h-2.5 w-2.5 rounded-full" />
            <i className="bg-muted/40 h-2.5 w-2.5 rounded-full" />
          </span>
          <span className="text-muted truncate font-mono text-xs">
            ~/projects/{project.slug}
          </span>
        </div>
        {project.hero && (
          <ResponsiveImage
            asset={project.hero}
            sizes="(min-width: 1024px) 380px, (min-width: 768px) 45vw, 100vw"
            className="border-line aspect-[16/9] w-full border-b object-cover"
          />
        )}
        <div className="flex flex-1 flex-col p-5">
          <p className="text-accent font-mono text-xs">{project.category}</p>
          <H className="mt-2 text-lg leading-snug font-semibold break-words">
            <Link
              href={`/projects/${project.slug}`}
              className="after:absolute after:inset-0"
            >
              {project.title}
            </Link>
          </H>
          <p className="text-muted mt-2 flex-1">{project.shortDescription}</p>
          {project.techStack.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Technologies">
              {project.techStack.map((t) => (
                <li key={t}>
                  <Badge>{t}</Badge>
                </li>
              ))}
            </ul>
          )}
          <p className="group-hover:text-accent mt-5 text-sm font-medium transition-colors">
            View project
          </p>
        </div>
      </article>
    </TiltCard>
  );
}
