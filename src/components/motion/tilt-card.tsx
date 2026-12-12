"use client";

import { m, useMotionValue, useSpring } from "framer-motion";
import type { ReactNode } from "react";
import { MOTION, normalizedPointer, tiltFor } from "@/lib/motion";
import { useMotionEnabled } from "./use-motion";

/**
 * Subtle 3D tilt and lift for a card (at most MOTION.tiltMaxDeg). Mouse only: touch, keyboard and reduced-motion
 * visitors get the plain card, and the card is a normal block whose layout never changes.
 */
export function TiltCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const enabled = useMotionEnabled({ finePointer: true });
  const spring = { stiffness: 220, damping: 22, mass: 0.6 };
  const rx = useSpring(useMotionValue(0), spring);
  const ry = useSpring(useMotionValue(0), spring);
  const lift = useSpring(useMotionValue(0), spring);

  if (!enabled) return <div className={className}>{children}</div>;
  return (
    <div className={className} style={{ perspective: 900 }}>
      <m.div
        className="h-full"
        style={{
          rotateX: rx,
          rotateY: ry,
          z: lift,
          transformStyle: "preserve-3d",
          willChange: "transform",
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const { nx, ny } = normalizedPointer(
            e.clientX,
            e.clientY,
            e.currentTarget.getBoundingClientRect(),
          );
          const t = tiltFor(nx, ny);
          rx.set(t.rotateX);
          ry.set(t.rotateY);
          lift.set(12);
        }}
        onPointerLeave={() => {
          rx.set(0);
          ry.set(0);
          lift.set(0);
        }}
      >
        {children}
      </m.div>
    </div>
  );
}

export const TILT_MAX = MOTION.tiltMaxDeg;
