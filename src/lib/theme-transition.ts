import { flushSync } from "react-dom";

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void | Promise<void>) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

/**
 * Runs a theme change with a circular reveal growing from `origin` (the toggle button) when the browser supports
 * View Transitions and the visitor allows motion. Everywhere else the theme just switches instantly.
 * The change itself is always applied exactly once, whichever path runs.
 */
export function withThemeTransition(
  apply: () => void,
  origin?: { x: number; y: number },
) {
  const doc = document as ViewTransitionDoc;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduced) return apply();

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? 0;
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  let transition: ReturnType<NonNullable<ViewTransitionDoc["startViewTransition"]>>;
  try {
    transition = doc.startViewTransition(() => flushSync(apply));
  } catch {
    return apply();
  }
  transition.ready
    .then(() =>
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 550,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      ),
    )
    .catch(() => {}); // a skipped transition is fine; the theme is already applied
}
