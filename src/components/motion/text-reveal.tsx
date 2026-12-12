"use client";

import { m } from "framer-motion";
import { Fragment } from "react";
import { MOTION } from "@/lib/motion";
import { useScrollReveal } from "./reveal";

/**
 * Words rise out of a mask one by one. Plain text in the server HTML (nothing hidden, nothing extra for
 * screen readers: the words are ordinary inline text separated by spaces).
 */
export function TextReveal({
  text,
  className,
  stagger = 0.045,
}: {
  text: string;
  className?: string;
  stagger?: number;
}) {
  const { ref, controls } = useScrollReveal<HTMLElement>();
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <m.span
      ref={ref as never}
      className={className}
      initial={false}
      animate={controls}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: stagger } } }}
    >
      {words.map((w, i) => (
        <Fragment key={`${w}-${i}`}>
          {i > 0 && " "}
          {/* the padding/negative margin keeps descenders from being clipped by the mask */}
          <span className="-mb-[0.15em] inline-block overflow-hidden pb-[0.15em] align-bottom">
            <m.span
              className="inline-block"
              variants={{
                hidden: { y: "110%" },
                visible: {
                  y: 0,
                  transition: { duration: MOTION.duration, ease: MOTION.ease },
                },
              }}
            >
              {w}
            </m.span>
          </span>
        </Fragment>
      ))}
    </m.span>
  );
}
