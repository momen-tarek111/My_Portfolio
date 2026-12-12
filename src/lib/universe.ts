/**
 * Pure logic for the hero "Developer Universe" (spec §10): quality tiers, how nodes are laid out on orbits,
 * which labels to show, and the scroll/pointer maths. Kept free of three.js and the DOM so it is testable
 * offline and shared by the static SVG composition and the 3D scene (they show the same arrangement).
 */
export type Quality = "static" | "lite" | "full";

export type QualityEnv = {
  reducedMotion: boolean;
  saveData?: boolean;
  webgl: boolean;
  cores?: number; // navigator.hardwareConcurrency
  memoryGb?: number; // navigator.deviceMemory (not available everywhere)
  coarsePointer: boolean; // touch-first device
  width: number; // viewport width in CSS px
};

/**
 * Decides how much 3D to show.
 *  static: reduced motion, data saver, no WebGL, or a clearly weak device. A still composition only.
 *  lite:   phones/tablets and modest machines. A simplified scene.
 *  full:   capable desktops.
 * Unknown hardware hints are not held against the visitor.
 */
export function chooseQuality(e: QualityEnv): Quality {
  if (e.reducedMotion || e.saveData || !e.webgl) return "static";
  if (
    (e.cores !== undefined && e.cores <= 2) ||
    (e.memoryGb !== undefined && e.memoryGb <= 2)
  )
    return "static";
  if (e.coarsePointer || e.width < 768) return "lite";
  if (
    (e.cores !== undefined && e.cores <= 4) ||
    (e.memoryGb !== undefined && e.memoryGb <= 4)
  )
    return "lite";
  return "full";
}

export type QualityConfig = {
  maxNodes: number;
  particles: number;
  coreDetail: number; // icosahedron subdivisions for the shader core
  dprMax: number;
  connections: boolean;
  hover: boolean; // pointer hover/magnet interaction
  trails: boolean; // animated energy-flow rings
};
export const QUALITY: Record<Exclude<Quality, "static">, QualityConfig> = {
  lite: {
    maxNodes: 7,
    particles: 140,
    coreDetail: 8,
    dprMax: 1.5,
    connections: true,
    hover: false,
    trails: false,
  },
  full: {
    maxNodes: 12,
    particles: 650,
    coreDetail: 20,
    dprMax: 2,
    connections: true,
    hover: true,
    trails: true,
  },
};

/** The stack called out in the spec, in the order we prefer to show it. */
export const PREFERRED_LABELS = [
  "React",
  "Next.js",
  "TypeScript",
  "ASP.NET",
  "Spring Boot",
  "Node.js",
  "Angular",
  "PostgreSQL",
  "MongoDB",
  "SQL Server",
  "Python",
  "Docker",
] as const;

/** Labels come from the visible Skills in the admin; the preferred list only decides which and in what order. */
export function pickLabels(skillNames: string[], max: number): string[] {
  const names = [...new Set(skillNames.map((n) => n.trim()).filter(Boolean))];
  const byLower = new Map(names.map((n) => [n.toLowerCase(), n]));
  const preferred = PREFERRED_LABELS.map((p) => byLower.get(p.toLowerCase())).filter(
    (n): n is string => Boolean(n),
  );
  const rest = names.filter((n) => !preferred.includes(n));
  return [...preferred, ...rest].slice(0, Math.max(0, max));
}

/** How many nodes the scene draws (and so how many labels it shows). Shared by the scene and its label overlay. */
export const nodeCountFor = (maxNodes: number, labelCount: number) =>
  Math.min(maxNodes, Math.max(labelCount, 6));

export const SHAPES = [
  "octahedron",
  "icosahedron",
  "box",
  "tetrahedron",
  "dodecahedron",
  "torus",
] as const;
export type Shape = (typeof SHAPES)[number];

export type NodeLayout = {
  index: number;
  orbit: number; // 0 = inner
  radius: number;
  phase: number; // radians at t = 0
  speed: number; // radians per second (sign = direction)
  tiltX: number;
  tiltZ: number;
  shape: Shape;
};

export const ORBITS = [
  { radius: 2.1, speed: 0.34, tiltX: 0.35, tiltZ: 0.1 },
  { radius: 3.0, speed: -0.24, tiltX: -0.5, tiltZ: 0.35 },
  { radius: 3.9, speed: 0.17, tiltX: 0.15, tiltZ: -0.45 },
] as const;

/** Spreads `count` nodes over the three orbits (inner orbits get fewer), evenly spaced on each. */
export function layoutNodes(count: number): NodeLayout[] {
  const n = Math.max(0, Math.floor(count));
  const orbitOf = (i: number) => (i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2);
  const per = [0, 0, 0];
  for (let i = 0; i < n; i++) per[orbitOf(i)]++;
  const seen = [0, 0, 0];
  return Array.from({ length: n }, (_, i) => {
    const o = orbitOf(i);
    const k = seen[o]++;
    const orb = ORBITS[o];
    return {
      index: i,
      orbit: o,
      radius: orb.radius,
      phase: (k / Math.max(1, per[o])) * Math.PI * 2 + o * 0.7,
      speed: orb.speed,
      tiltX: orb.tiltX,
      tiltZ: orb.tiltZ,
      shape: SHAPES[i % SHAPES.length],
    };
  });
}

export type Vec3 = { x: number; y: number; z: number };

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/** 0 at the top of the page, 1 once the hero has scrolled out. */
export function scrollProgress(scrollY: number, heroHeight: number) {
  if (!Number.isFinite(scrollY) || !Number.isFinite(heroHeight) || heroHeight <= 0)
    return 0;
  return clamp01(scrollY / heroHeight);
}

/**
 * Where a node is at time `t` seconds. `scroll` (0..1) widens the orbits and adds a slow lift, so the
 * constellation "comes apart" as the next section arrives.
 */
export function nodePosition(l: NodeLayout, t: number, scroll = 0): Vec3 {
  const a = l.phase + l.speed * t;
  const r = l.radius * (1 + easeOutCubic(scroll) * 0.7);
  // a point on a circle in the orbit plane...
  let x = Math.cos(a) * r;
  let y = 0;
  let z = Math.sin(a) * r;
  // ...tilted about X, then about Z
  const cx = Math.cos(l.tiltX);
  const sx = Math.sin(l.tiltX);
  [y, z] = [y * cx - z * sx, y * sx + z * cx];
  const cz = Math.cos(l.tiltZ);
  const sz = Math.sin(l.tiltZ);
  [x, y] = [x * cz - y * sz, x * sz + y * cz];
  return { x, y: y + easeOutCubic(scroll) * 0.9 * (l.orbit - 1), z };
}

/**
 * Camera pose from pointer (each -1..1) and scroll (0..1): gentle parallax, and it pulls back and up as the
 * hero scrolls away. Numbers only; the scene eases toward it every frame.
 */
export function cameraFor(pointerX: number, pointerY: number, scroll: number) {
  const p = clamp01(scroll);
  const px = Math.max(-1, Math.min(1, pointerX));
  const py = Math.max(-1, Math.min(1, pointerY));
  return { x: px * 0.9, y: py * 0.55 + p * 1.1, z: 11.8 + easeOutCubic(p) * 3.5 };
}

/**
 * Magnetic pull: nodes within `radius` of the pointer (both in the scene's XY plane) drift toward it, strongest
 * close by, fading smoothly to zero at the edge. The shift never exceeds `max`.
 */
export function magnetPull(
  node: Vec3,
  pointer: { x: number; y: number },
  o: { radius?: number; strength?: number; max?: number } = {},
) {
  const radius = o.radius ?? 2.4;
  const strength = o.strength ?? 0.35;
  const max = o.max ?? 0.6;
  const dx = pointer.x - node.x;
  const dy = pointer.y - node.y;
  const d = Math.hypot(dx, dy);
  if (d >= radius || d === 0) return { x: 0, y: 0 };
  const falloff = 1 - d / radius;
  const k = Math.min(max, d * strength * falloff * 2) / d;
  return { x: dx * k, y: dy * k };
}

/** Edges for the connection lines: every node to the core, plus each node to the next one on its orbit. */
export function connections(layouts: NodeLayout[]): [number, number][] {
  const edges: [number, number][] = [];
  const lastOnOrbit = new Map<number, number>();
  const firstOnOrbit = new Map<number, number>();
  for (const l of layouts) {
    edges.push([-1, l.index]); // -1 = the core
    const prev = lastOnOrbit.get(l.orbit);
    if (prev !== undefined) edges.push([prev, l.index]);
    else firstOnOrbit.set(l.orbit, l.index);
    lastOnOrbit.set(l.orbit, l.index);
  }
  // close each orbit's loop when it has 3+ nodes
  for (const [orbit, first] of firstOnOrbit) {
    const last = lastOnOrbit.get(orbit)!;
    if (last !== first && layouts.filter((l) => l.orbit === orbit).length >= 3)
      edges.push([last, first]);
  }
  return edges;
}

/** Which nodes should react when `hovered` is hovered: its neighbours in the connection graph. */
export function neighboursOf(hovered: number, edges: [number, number][]): Set<number> {
  const out = new Set<number>();
  for (const [a, b] of edges) {
    if (a === hovered && b >= 0) out.add(b);
    if (b === hovered && a >= 0) out.add(a);
  }
  return out;
}
