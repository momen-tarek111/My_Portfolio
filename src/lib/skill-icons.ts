import { SKILL_ICON_DATA } from "@/lib/skill-icons-data";
import { AUTO_GLYPH_BY_SLUG, SKILL_GLYPHS } from "@/lib/skill-glyphs";

/** Same slug rules as scripts/gen-skill-icons.mjs. */
export function skillIconSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/#/g, "sharp")
    .replace(/\./g, "dot")
    .replace(/[^a-z0-9]/g, "");
}

export type ResolvedSkillIcon =
  | { kind: "brand"; title: string; path: string }
  | { kind: "glyph"; path: string }
  | { kind: "image"; url: string }
  | null;

/** Only images from our own Cloudinary are allowed (matches the site's CSP). */
export function isAllowedIconUrl(v: string): boolean {
  return /^https:\/\/res\.cloudinary\.com\/[^\s"'<>]+$/.test(v);
}

/**
 * Icon for a skill. The admin `icon` field wins:
 *  - a built-in name ("docker", "react", or a glyph like "database"),
 *  - an image link from your Cloudinary media library (https://res.cloudinary.com/...),
 *  - "none" to hide the icon.
 * Empty = derive from the skill name. Null = nothing found (monogram is drawn).
 */
export function resolveSkillIcon(name: string, icon?: string): ResolvedSkillIcon {
  const custom = icon?.trim();
  if (custom && isAllowedIconUrl(custom)) return { kind: "image", url: custom };
  if (custom && skillIconSlug(custom) === "none") return null;
  const key = skillIconSlug(custom || name);
  const brand = SKILL_ICON_DATA[key];
  if (brand) return { kind: "brand", ...brand };
  const glyph = SKILL_GLYPHS[key] ?? SKILL_GLYPHS[AUTO_GLYPH_BY_SLUG[key] ?? ""];
  if (glyph) return { kind: "glyph", path: glyph };
  return null;
}

export function isIconHidden(icon?: string): boolean {
  return !!icon && !isAllowedIconUrl(icon.trim()) && skillIconSlug(icon.trim()) === "none";
}

export function monogram(name: string): string {
  const letters = name.replace(/[^A-Za-z0-9+#]/g, "");
  return (letters.slice(0, 2) || "?").replace(/^./, (c) => c.toUpperCase());
}
