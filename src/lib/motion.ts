/**
 * Motion tokens and pure helpers (spec §41). Every animated component takes its timing from here so the whole
 * site moves the same way, and the maths is testable without a browser.
 */
export const MOTION = {
  duration: 0.5,
  durationFast: 0.25,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  distance: 16,
  stagger: 0.07,
  /** An element reveals when it is this far inside the viewport's bottom edge. */
  viewMargin: "0px 0px -12% 0px",
  tiltMaxDeg: 5,
  magnetRadius: 90,
  magnetStrength: 0.3,
  magnetMaxPx: 10,
} as const;

export type Direction = "up" | "down" | "left" | "right" | "none";

/** Where an element starts before it travels to its place. "up" means it rises, so it starts below. */
export function offsetFor(direction: Direction, distance: number = MOTION.distance) {
  switch (direction) {
    case "up":
      return { x: 0, y: distance };
    case "down":
      return { x: 0, y: -distance };
    case "left":
      return { x: distance, y: 0 };
    case "right":
      return { x: -distance, y: 0 };
    default:
      return { x: 0, y: 0 };
  }
}

/**
 * Only elements that start entirely below the fold are ever hidden for a reveal. Anything the visitor can already
 * see at load stays visible, so nothing flashes and nothing important waits on JavaScript.
 */
export const shouldArm = (top: number, viewportHeight: number) =>
  Number.isFinite(top) && Number.isFinite(viewportHeight) && top >= viewportHeight;

export const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

type Rect = { left: number; top: number; width: number; height: number };

/** Pointer position inside a box as -1..1 on each axis (0,0 = centre). */
export function normalizedPointer(px: number, py: number, r: Rect) {
  if (r.width <= 0 || r.height <= 0) return { nx: 0, ny: 0 };
  return {
    nx: clamp(((px - r.left) / r.width) * 2 - 1, -1, 1),
    ny: clamp(((py - r.top) / r.height) * 2 - 1, -1, 1),
  };
}

/** Card tilt: the edge nearest the pointer dips toward the viewer. Never exceeds `max` degrees. */
export function tiltFor(nx: number, ny: number, max: number = MOTION.tiltMaxDeg) {
  return { rotateX: -clamp(ny, -1, 1) * max || 0, rotateY: clamp(nx, -1, 1) * max || 0 };
}

/** Magnetic pull toward the pointer while it is within `radius` of the element's centre; zero outside. */
export function magnetFor(
  px: number,
  py: number,
  r: Rect,
  o: { radius?: number; strength?: number; max?: number } = {},
) {
  const radius = o.radius ?? MOTION.magnetRadius;
  const strength = o.strength ?? MOTION.magnetStrength;
  const max = o.max ?? MOTION.magnetMaxPx;
  const dx = px - (r.left + r.width / 2);
  const dy = py - (r.top + r.height / 2);
  // distance from the edge of the box, so big buttons don't need a huge radius
  const outX = Math.max(0, Math.abs(dx) - r.width / 2);
  const outY = Math.max(0, Math.abs(dy) - r.height / 2);
  if (Math.hypot(outX, outY) > radius) return { x: 0, y: 0 };
  return { x: clamp(dx * strength, -max, max), y: clamp(dy * strength, -max, max) };
}

export type CursorKind = "default" | "link" | "external" | "project" | "text";

/** Describes the element under the pointer (the caller extracts these plain facts from the DOM). */
export type CursorTarget = {
  tag: string;
  dataCursor?: string | null;
  anchorHref?: string | null;
  anchorTarget?: string | null;
  anchorHost?: string | null;
  role?: string | null;
  editable?: boolean;
  pageHost: string;
};

const TEXT_INPUTS = new Set(["input", "textarea", "select"]);
const CLICKABLE = new Set(["a", "button", "summary", "label"]);

/** Which cursor treatment to show. "text" means: hide ours and let the browser's own text cursor through. */
export function cursorKindFor(t: CursorTarget): CursorKind {
  const tag = t.tag.toLowerCase();
  if (t.editable || TEXT_INPUTS.has(tag)) return "text";
  if (t.dataCursor === "project") return "project";
  if (t.anchorHref) {
    const external =
      t.anchorTarget === "_blank" ||
      (/^https?:\/\//i.test(t.anchorHref) &&
        !!t.anchorHost &&
        t.anchorHost !== t.pageHost);
    return external ? "external" : "link";
  }
  if (CLICKABLE.has(tag) || t.role === "button" || t.role === "link") return "link";
  return "default";
}
