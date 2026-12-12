import { SectionHeader } from "@/components/ui/section-header";
import { isIconHidden, monogram, resolveSkillIcon } from "@/lib/skill-icons";
import type { Skill, SkillGroup } from "@/types/content";

function SkillMark({ skill }: { skill: Skill }) {
  if (isIconHidden(skill.icon)) return null;
  const icon = resolveSkillIcon(skill.name, skill.icon);
  return (
    <span
      aria-hidden="true"
      className="border-line bg-bg-2 text-muted group-hover:border-accent group-hover:text-accent grid h-10 w-10 shrink-0 place-items-center rounded-md border transition-colors"
    >
      {icon?.kind === "brand" ? (
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" focusable="false">
          <path d={icon.path} />
        </svg>
      ) : icon?.kind === "glyph" ? (
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          focusable="false"
        >
          <path d={icon.path} />
        </svg>
      ) : icon?.kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element -- small custom logo from Cloudinary
        <img src={icon.url} alt="" width={22} height={22} loading="lazy" className="h-[22px] w-[22px] object-contain" />
      ) : (
        <span className="font-mono text-xs font-semibold tracking-tight">{monogram(skill.name)}</span>
      )}
    </span>
  );
}

function SkillTile({ skill }: { skill: Skill }) {
  return (
    <li
      title={skill.levelLabel || undefined}
      className="group border-line bg-code hover:border-accent hover:shadow-2 relative flex min-w-0 items-center gap-3 overflow-hidden rounded-lg border p-3 transition-[border-color,box-shadow,transform] motion-safe:hover:-translate-y-0.5"
    >
      <span
        aria-hidden="true"
        className="from-accent to-accent-2 absolute inset-y-0 left-0 w-0.5 bg-gradient-to-b opacity-0 transition-opacity group-hover:opacity-100"
      />
      <SkillMark skill={skill} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{skill.name}</span>
        {skill.levelLabel ? (
          <span className="text-muted block truncate font-mono text-xs">{skill.levelLabel}</span>
        ) : null}
      </span>
    </li>
  );
}

export function SkillsSection({
  groups,
  heading = "Skills",
  description = "The languages, frameworks and tools I work with.",
}: {
  groups: SkillGroup[];
  heading?: string;
  description?: string;
}) {
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="skills" className="space-y-8">
      <SectionHeader id="skills" title={heading} description={description || undefined} />
      <dl className="divide-line border-line divide-y border-y">
        {groups.map((g) => (
          <div key={g.category} className="grid grid-cols-1 gap-3 py-6 md:grid-cols-[10rem_1fr]">
            <dt className="text-muted font-mono text-sm md:pt-3">{g.category}</dt>
            <dd>
              <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
                {g.skills.map((s) => (
                  <SkillTile key={s.id} skill={s} />
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
