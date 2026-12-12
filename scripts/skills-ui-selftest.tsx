import { renderToStaticMarkup } from "react-dom/server";
import { SkillsSection } from "../src/components/sections/skills-section";
import { resolveSkillIcon, skillIconSlug } from "../src/lib/skill-icons";

let n = 0;
function ok(c: unknown, m: string) {
  if (!c) throw new Error("FAIL: " + m);
  n++;
}
const sk = (id: string, name: string, extra: object = {}) => ({
  id, category: "Tools", name, visible: true, order: 0, ...extra,
});
ok(skillIconSlug("C++") === "cplusplus", "slug c++");
ok(skillIconSlug("Node.js") === "nodedotjs", "slug node.js");
ok(resolveSkillIcon("Docker")?.kind === "brand", "auto icon");
ok(resolveSkillIcon("Docker", "none") === null, "none hides");
ok(resolveSkillIcon("Whatever", "react")?.kind === "brand", "override");
ok(resolveSkillIcon("Zoho development")?.kind === "glyph", "auto glyph for names without a logo");
ok(resolveSkillIcon("Something", "database")?.kind === "glyph", "glyph by name");
ok(resolveSkillIcon("X", "https://res.cloudinary.com/demo/a.png")?.kind === "image", "cloudinary url");
ok(resolveSkillIcon("X", "https://evil.example/a.png") === null, "other hosts rejected");
ok(resolveSkillIcon("Totally unknown") === null, "unknown -> null");
const html = renderToStaticMarkup(
  <SkillsSection groups={[{ category: "Tools", skills: [
    sk("1", "Docker", { levelLabel: "Daily use" }),
    sk("2", "Zoho development"),
    sk("4", "Mystery tool"),
    sk("3", "Git", { icon: "none" }),
  ] }]} />,
);
ok(html.includes("Daily use"), "level label visible");
ok(html.includes("<svg"), "svg rendered");
ok(html.includes(">My<"), "monogram fallback");
ok(!/\d+\s*%/.test(html), "no percentages");
ok((html.match(/<svg/g) ?? []).length === 2, "none hides icon (Docker + Zoho glyph only)");
ok(!html.includes(">Gi<"), "hidden has no monogram");
console.log(`skills-ui selftest: ${n} checks passed`);
