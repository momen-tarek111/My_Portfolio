import type { ReactNode } from "react";

/**
 * Heading glitch: two offset colour slices that flash once shortly after load and again on hover/focus.
 * Pure CSS (see globals.css), so it costs no JavaScript and is off for reduced motion.
 * The slices are generated content with empty alt text, so screen readers hear the heading once.
 */
export function GlitchText({ children, text }: { children: ReactNode; text: string }) {
  return (
    <span className="glitch" data-text={text}>
      {children}
    </span>
  );
}
