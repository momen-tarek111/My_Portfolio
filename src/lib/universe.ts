/**
 * Pure logic for the hero 3D scene (spec §10): quality tiers and scroll maths. The layer layout lives in
 * stack-layers.ts. Kept free of three.js and the DOM so it is testable offline.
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
  perLayer: number; // skills shown on each layer
  dust: number; // tiny floating points around the stack
  dprMax: number;
  hover: boolean; // pointer hover: the hovered layer opens a gap
};
export const QUALITY: Record<Exclude<Quality, "static">, QualityConfig> = {
  lite: { perLayer: 3, dust: 0, dprMax: 1.5, hover: false },
  full: { perLayer: 4, dust: 140, dprMax: 2, hover: true },
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/** 0 at the top of the page, 1 once the hero has scrolled out. */
export function scrollProgress(scrollY: number, heroHeight: number) {
  if (!Number.isFinite(scrollY) || !Number.isFinite(heroHeight) || heroHeight <= 0)
    return 0;
  return clamp01(scrollY / heroHeight);
}
