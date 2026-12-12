"use client";

import { m, useAnimationControls, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { MOTION_TAGS, type MotionTag } from "./tags";
import { type Direction, MOTION, offsetFor, shouldArm } from "@/lib/motion";

/**
 * Scroll reveal that can never hide content by accident:
 *  - the server renders everything visible (no initial hidden style);
 *  - after hydration only elements that start entirely below the fold are hidden, then revealed as they scroll in;
 *  - reduced motion: nothing is ever hidden or moved.
 * `data-reveal="pending"` marks hidden elements so print styles can force them visible.
 */
export function useScrollReveal<T extends HTMLElement>() {
  const reduced = useReducedMotion();
  const ref = useRef<T>(null);
  const controls = useAnimationControls();
  const armed = useRef(false);
  const inView = useInView(ref, { once: true, margin: MOTION.viewMargin });

  useEffect(() => {
    const el = ref.current;
    if (reduced || !el) return;
    if (shouldArm(el.getBoundingClientRect().top, window.innerHeight)) {
      armed.current = true;
      el.dataset.reveal = "pending";
      controls.set("hidden");
    }
  }, [reduced, controls]);

  useEffect(() => {
    const el = ref.current;
    if (!inView || !armed.current || !el) return;
    armed.current = false;
    void controls.start("visible").then(() => delete el.dataset.reveal);
  }, [inView, controls]);

  return { ref, controls };
}

type Common = {
  children: ReactNode;
  as?: MotionTag;
  className?: string;
  /** Seconds to wait before this element animates (after it scrolls into view). */
  delay?: number;
  distance?: number;
};

function variantsFor(
  from: { x?: number; y?: number; scale?: number },
  delay: number,
  duration: number = MOTION.duration,
) {
  return {
    hidden: { opacity: 0, ...from },
    visible: {
      opacity: 1,
      x: 0,
      y: 0,
      scale: 1,
      transition: { duration, ease: MOTION.ease, delay },
    },
  };
}

function Base({
  as = "div",
  className,
  children,
  from,
  delay = 0,
}: Omit<Common, "distance"> & { from: { x?: number; y?: number; scale?: number } }) {
  const { ref, controls } = useScrollReveal<HTMLElement>();
  const Comp = MOTION_TAGS[as] as typeof m.div;
  return (
    <Comp
      ref={ref as never}
      className={className}
      initial={false}
      animate={controls}
      variants={variantsFor(from, delay)}
    >
      {children}
    </Comp>
  );
}

/** Fades in and drifts into place from `direction`. The default building block for sections. */
export function Reveal({
  direction = "up",
  distance = MOTION.distance,
  ...rest
}: Common & { direction?: Direction }) {
  return <Base {...rest} from={offsetFor(direction, distance)} />;
}

/** Opacity only. */
export function FadeIn(props: Omit<Common, "distance">) {
  return <Base {...props} from={{}} />;
}

/** Slides a longer distance from a required side. */
export function SlideIn({
  direction,
  distance = MOTION.distance * 2.5,
  ...rest
}: Common & { direction: Exclude<Direction, "none"> }) {
  return <Base {...rest} from={offsetFor(direction, distance)} />;
}

/** Scales up slightly while fading in. */
export function ScaleIn(props: Omit<Common, "distance">) {
  return <Base {...props} from={{ scale: 0.96 }} />;
}
