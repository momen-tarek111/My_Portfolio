"use client";

import { LazyMotion, MotionConfig, domAnimation } from "framer-motion";
import type { ReactNode } from "react";

/**
 * One provider for the public site. `reducedMotion="user"` makes Framer Motion drop transform animations
 * for visitors who ask for less motion; our own components also check it and skip effects entirely.
 * Only the DOM animation features are loaded (the small bundle), and `m.*` components are used throughout.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}
