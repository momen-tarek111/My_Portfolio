/**
 * Pure logic for the hero "Stack Layers" scene: a few glass layers floating above each other (one per skill
 * category from the admin), each carrying that category's skills. Shared by the 3D scene and the still SVG so both
 * show the same arrangement. No three.js and no DOM here, so it is testable offline.
 */
import { clamp01, easeOutCubic } from "@/lib/universe";

export type StackLayerInput = { title: string; skills: string[] };
export const MAX_LAYERS = 4;

/** Skills shown first inside a layer (the stack called out in the spec). */
const PREFERRED = [
  "react", "next.js", "typescript", "asp.net", "spring boot", "node.js", "angular",
  "postgresql", "mongodb", "sql server", "python", "docker",
];

/**
 * Layers come from the visible Skills in the admin, in the admin's order ("Other" last), at most 4, each with at
 * most `perLayer` real skill names. Nothing is invented.
 */
export function pickLayers(
  groups: { category: string; skills: string[] }[],
  perLayer: number,
): StackLayerInput[] {
  const rank = (s: string) => {
    const i = PREFERRED.indexOf(s.toLowerCase());
    return i < 0 ? PREFERRED.length : i;
  };
  const clean = groups
    .map((g) => ({
      title: g.category.trim(),
      skills: [...new Set(g.skills.map((s) => s.trim()).filter(Boolean))],
    }))
    .filter((g) => g.title && g.skills.length > 0);
  const other = (g: { title: string }) => /^other$/i.test(g.title);
  return [...clean.filter((g) => !other(g)), ...clean.filter(other)]
    .slice(0, MAX_LAYERS)
    .map((g) => ({
      title: g.title,
      // stable sort: preferred skills first, the admin's order otherwise
      skills: g.skills
        .map((s, i) => ({ s, i }))
        .sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
        .map((x) => x.s)
        .slice(0, Math.max(0, perLayer)),
    }));
}

/** Slab footprint (scene units) and thickness. */
export const SLAB = { w: 4.6, d: 3.2, h: 0.14 } as const;
export const BASE_YAW = 0.6;
export const BASE_PITCH = 0.28;

/** Where skill number `i` of `count` sits on a slab (x, z in scene units, slab centre = 0). */
export function slotOf(i: number, count: number): { x: number; z: number } {
  if (count <= 1) return { x: 0, z: 0 };
  const col = i % 2;
  const row = Math.floor(i / 2);
  return {
    x: col === 0 ? -1.2 : 1.2,
    z: count <= 2 ? 0 : row === 0 ? -0.75 : 0.75,
  };
}

/**
 * Height of layer `i` (0 = top). The layers drift apart as the hero scrolls away, and while one layer is hovered
 * the others open a gap around it.
 */
export function layerTargetY(
  i: number,
  count: number,
  scroll = 0,
  hovered: number | null = null,
): number {
  const gap = 1.35 + easeOutCubic(scroll) * 0.8;
  let y = ((count - 1) / 2 - i) * gap;
  if (hovered !== null) y += i < hovered ? 0.4 : i > hovered ? -0.4 : 0;
  return y;
}

/** The stack turns a full 360° every 24 seconds, all the time. */
export const SPIN_SPEED = (Math.PI * 2) / 24;

/** Pointer follow on top of the constant spin (the spin itself is accumulated by the scene). Small; numbers only. */
export function stackPose(pointerX: number, pointerY: number, scroll: number) {
  const px = Math.max(-1, Math.min(1, pointerX));
  const py = Math.max(-1, Math.min(1, pointerY));
  return {
    rotY: px * 0.3,
    rotX: -py * 0.08,
    camZ: 14.5 + easeOutCubic(clamp01(scroll)) * 3,
  };
}

/** Orthographic projection used by the still SVG: yaw, then a fixed downward pitch. Rounded for stable markup. */
export function isoProject(x: number, y: number, z: number, scale: number) {
  const c = Math.cos(BASE_YAW);
  const s = Math.sin(BASE_YAW);
  const xr = x * c - z * s;
  const zr = x * s + z * c;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    x: r2(200 + xr * scale),
    y: r2(200 + (-y * Math.cos(BASE_PITCH) + zr * Math.sin(BASE_PITCH)) * scale),
  };
}
