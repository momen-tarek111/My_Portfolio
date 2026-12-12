"use client";

import { m } from "framer-motion";
import type { ReactNode } from "react";
import { type Direction, MOTION, offsetFor } from "@/lib/motion";
import { MOTION_TAGS, type MotionTag } from "./tags";
import { useScrollReveal } from "./reveal";

/** Reveals its StaggerItem children one after another when the group scrolls into view. */
export function StaggerContainer({
  children,
  as = "div",
  className,
  stagger = MOTION.stagger,
}: {
  children: ReactNode;
  as?: MotionTag;
  className?: string;
  stagger?: number;
}) {
  const { ref, controls } = useScrollReveal<HTMLElement>();
  const Comp = MOTION_TAGS[as] as typeof m.div;
  return (
    <Comp
      ref={ref as never}
      className={className}
      initial={false}
      animate={controls}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: stagger, delayChildren: 0.05 } },
      }}
    >
      {children}
    </Comp>
  );
}

/** A child of StaggerContainer. On its own (outside a container) it simply renders, visible. */
export function StaggerItem({
  children,
  as = "div",
  className,
  direction = "up",
}: {
  children: ReactNode;
  as?: MotionTag;
  className?: string;
  direction?: Direction;
}) {
  const Comp = MOTION_TAGS[as] as typeof m.div;
  return (
    <Comp
      className={className}
      variants={{
        hidden: { opacity: 0, ...offsetFor(direction) },
        visible: {
          opacity: 1,
          x: 0,
          y: 0,
          transition: { duration: MOTION.duration, ease: MOTION.ease },
        },
      }}
    >
      {children}
    </Comp>
  );
}
