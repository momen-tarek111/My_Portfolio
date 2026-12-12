/**
 * Pure logic for the hero "Skill Globe": every skill sits on a sphere (evenly spread), colored by its category, and the
 * sphere turns 360° all the time. Shared by the 3D scene and the still SVG. No three.js, no DOM: testable offline.
 */
export type GlobeSkill = { name: string; group: number; category: string };

/** Skills shown first (the stack called out in the spec). */
const PREFERRED = [
  "react", "next.js", "typescript", "asp.net", "asp.net core", "spring boot", "node.js", "angular",
  "postgresql", "mongodb", "sql server", "python", "docker",
];

/**
 * Takes the admin's visible skills and returns at most `max` of them, mixing the categories evenly (round robin) so
 * the globe never shows only one kind. Real skills only, deduplicated, preferred ones first inside a category.
 */
export function pickGlobeSkills(
  groups: { category: string; skills: string[] }[],
  max: number,
): GlobeSkill[] {
  const rank = (s: string) => {
    const i = PREFERRED.indexOf(s.toLowerCase());
    return i < 0 ? PREFERRED.length : i;
  };
  const seen = new Set<string>();
  const cats = groups
    .map((g, gi) => ({
      category: g.category.trim(),
      group: gi,
      skills: g.skills
        .map((s, i) => ({ s: s.trim(), i }))
        .filter(({ s }) => s.length > 0)
        .sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
        .map(({ s }) => s),
    }))
    .filter((g) => g.category && g.skills.length > 0);
  // renumber groups so colors are assigned 0,1,2... in order
  const out: GlobeSkill[] = [];
  const limit = Math.max(0, max);
  for (let round = 0; out.length < limit; round++) {
    let added = false;
    cats.forEach((c, ci) => {
      const s = c.skills[round];
      if (s === undefined || out.length >= limit) return;
      const key = s.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ name: s, group: ci, category: c.category });
      added = true;
    });
    if (!added && cats.every((c) => round >= c.skills.length)) break;
  }
  return out;
}

/** n evenly spread unit vectors on a sphere (Fibonacci spiral). */
export function fibonacciSphere(n: number): { x: number; y: number; z: number }[] {
  const out: { x: number; y: number; z: number }[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = n === 1 ? 0 : 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * golden;
    out.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r });
  }
  return out;
}

/** The globe turns a full 360° every 22 seconds, always (slower while one skill is highlighted). */
export const SPIN_SPEED = (Math.PI * 2) / 22;
export const GLOBE_RADIUS = 2.6;
export const AXIS_TILT = 0.32; // radians: the spin axis leans a little
export const VIEW_PITCH = 0.22; // the camera looks slightly down on the globe

/** Rotation applied to a point: spin around the tilted axis, then pitch. Returns scene-space x, y, z (z toward viewer). */
export function rotatePoint(p: { x: number; y: number; z: number }, yaw: number) {
  // spin around Y
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  let x = p.x * cy + p.z * sy;
  let y = p.y;
  let z = -p.x * sy + p.z * cy;
  // lean the axis (rotate around Z)
  const ct = Math.cos(AXIS_TILT);
  const st = Math.sin(AXIS_TILT);
  [x, y] = [x * ct - y * st, x * st + y * ct];
  // look slightly down (rotate around X)
  const cp = Math.cos(VIEW_PITCH);
  const sp = Math.sin(VIEW_PITCH);
  [y, z] = [y * cp - z * sp, y * sp + z * cp];
  return { x, y, z };
}

/** 0 (far side) .. 1 (facing the viewer), used to fade and scale labels. */
export const depthOf = (z: number, radius = 1) =>
  Math.min(1, Math.max(0, (z / radius + 1) / 2));

export const round2 = (v: number) => Math.round(v * 100) / 100;

/** Category colors as CSS (theme tokens), cycled by group number. */
export const GROUP_CSS = [
  "var(--accent)",
  "var(--accent-2)",
  "color-mix(in srgb, var(--accent) 50%, var(--accent-2))",
  "var(--fg)",
];
export const groupCss = (g: number) => GROUP_CSS[g % GROUP_CSS.length];
