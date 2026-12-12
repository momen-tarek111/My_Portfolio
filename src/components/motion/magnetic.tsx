"use client";

import { m, useMotionValue, useSpring } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { magnetFor } from "@/lib/motion";
import { useMotionEnabled } from "./use-motion";

/**
 * Pulls a call-to-action a few pixels toward the pointer when it comes close. Wraps the element without
 * touching its semantics (the link or button inside is unchanged). Off for touch and reduced motion.
 */
export function Magnetic({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const enabled = useMotionEnabled({ finePointer: true });
  const ref = useRef<HTMLSpanElement>(null);
  const spring = { stiffness: 260, damping: 18, mass: 0.5 };
  const x = useSpring(useMotionValue(0), spring);
  const y = useSpring(useMotionValue(0), spring);

  useEffect(() => {
    if (!enabled) return;
    const move = (e: PointerEvent) => {
      const el = ref.current;
      if (!el || e.pointerType !== "mouse") return;
      const p = magnetFor(e.clientX, e.clientY, el.getBoundingClientRect());
      x.set(p.x);
      y.set(p.y);
    };
    const reset = () => {
      x.set(0);
      y.set(0);
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", reset);
      reset();
    };
  }, [enabled, x, y]);

  if (!enabled)
    return <span className={`inline-block ${className ?? ""}`}>{children}</span>;
  return (
    <m.span ref={ref} className={`inline-block ${className ?? ""}`} style={{ x, y }}>
      {children}
    </m.span>
  );
}
