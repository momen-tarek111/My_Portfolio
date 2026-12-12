import { StaggerContainer, StaggerItem } from "@/components/motion/stagger";
import { Badge } from "@/components/ui/badge";
import { formatMonth } from "@/lib/utils/date";
import type { Experience } from "@/types/content";

export function ExperienceTimeline({
  items,
  headingLevel: H = "h3",
}: {
  items: Experience[];
  headingLevel?: "h2" | "h3";
}) {
  return (
    <StaggerContainer as="ol" className="border-line relative ml-2 space-y-10 border-l">
      {items.map((e) => (
        <StaggerItem as="li" key={e.id} className="relative pl-8">
          <span
            aria-hidden
            className="bg-accent ring-bg absolute top-2 -left-[5px] h-2.5 w-2.5 rounded-full ring-4"
          />
          <p className="text-muted font-mono text-sm">
            {formatMonth(e.startDate)} –{" "}
            {e.current || !e.endDate ? "Present" : formatMonth(e.endDate)}
          </p>
          <H className="mt-1 text-xl font-semibold">{e.role}</H>
          <p className="text-accent">{e.company}</p>
          {e.summary && <p className="text-muted mt-3 max-w-prose">{e.summary}</p>}
          {e.bullets.length > 0 && (
            <ul className="mt-3 max-w-prose list-disc space-y-1.5 pl-5">
              {e.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
          {e.technologies.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {e.technologies.map((t) => (
                <li key={t}>
                  <Badge>{t}</Badge>
                </li>
              ))}
            </ul>
          )}
        </StaggerItem>
      ))}
    </StaggerContainer>
  );
}
