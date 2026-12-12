import { SKILL_ICON_DATA } from "@/lib/skill-icons-data";
import { cn } from "@/lib/utils/cn";

const LINKEDIN_PATH =
  "M4 9h4v11H4zM6 3.5a2.3 2.3 0 110 4.6 2.3 2.3 0 010-4.6zM10 9h3.8v1.6c.6-1.1 1.9-1.9 3.6-1.9 3 0 3.6 2 3.6 4.6V20h-4v-5.8c0-1.4 0-2.7-1.6-2.7S14 12.7 14 14.1V20h-4V9z";
// WhatsApp mark from simple-icons (CC0).
const WHATSAPP_PATH =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z";
const MAIL_PATH = "M3 6h18v12H3zM3 7l9 6 9-6";

type Item = { key: string; label: string; handle: string; href: string; path: string; stroke?: boolean };

function handleOf(url: string): string {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    const last = parts.at(-1);
    return last ? `@${last}` : new URL(url).hostname;
  } catch {
    return url;
  }
}

/** Social profiles as design tiles (icon, platform, handle). Same links as the footer, nothing invented. */
export function SocialLinks({
  githubUrl,
  linkedinUrl,
  whatsappUrl,
  email,
  stacked,
  className,
}: {
  githubUrl?: string;
  linkedinUrl?: string;
  whatsappUrl?: string;
  email?: string;
  /** One tile per row (narrow columns such as the footer). */
  stacked?: boolean;
  className?: string;
}) {
  const items: Item[] = [
    githubUrl && { key: "github", label: "GitHub", handle: handleOf(githubUrl), href: githubUrl, path: SKILL_ICON_DATA.github?.path ?? "" },
    linkedinUrl && { key: "linkedin", label: "LinkedIn", handle: handleOf(linkedinUrl), href: linkedinUrl, path: LINKEDIN_PATH },
    whatsappUrl && { key: "whatsapp", label: "WhatsApp", handle: "Message me", href: whatsappUrl, path: WHATSAPP_PATH },
    email && { key: "email", label: "Email", handle: email, href: `mailto:${email}`, path: MAIL_PATH, stroke: true },
  ].filter((x): x is Item => Boolean(x) && Boolean((x as Item).path));
  if (items.length === 0) return null;
  return (
    <ul aria-label="Social profiles" className={cn("grid grid-cols-1 gap-3", !stacked && "min-[420px]:grid-cols-2", className)}>
      {items.map((i) => (
        <li key={i.key}>
          <a
            href={i.href}
            {...(i.key === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
            aria-label={`${i.label}: ${i.handle}`}
            className="group border-line bg-code hover:border-accent hover:shadow-2 relative flex items-center gap-3 overflow-hidden rounded-xl border p-3 transition-[border-color,box-shadow,transform] motion-safe:hover:-translate-y-0.5"
          >
            <span
              aria-hidden="true"
              className="from-accent/0 to-accent/10 absolute inset-0 bg-gradient-to-r opacity-0 transition-opacity group-hover:opacity-100"
            />
            <span
              aria-hidden="true"
              className="border-line bg-bg-2 text-muted group-hover:border-accent group-hover:bg-accent group-hover:text-bg relative grid h-11 w-11 shrink-0 place-items-center rounded-lg border transition-colors"
            >
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                focusable="false"
                fill={i.stroke ? "none" : "currentColor"}
                stroke={i.stroke ? "currentColor" : undefined}
                strokeWidth={i.stroke ? 1.7 : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={i.path} />
              </svg>
            </span>
            <span className="relative min-w-0 flex-1">
              <span className="block text-sm font-medium">{i.label}</span>
              <span className="text-muted block truncate font-mono text-xs">{i.handle}</span>
            </span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-muted group-hover:text-accent relative shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
            >
              <path d="M7 17L17 7M8 7h9v9" />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}
