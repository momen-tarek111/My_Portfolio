"use client";

import { m, useMotionValue, useSpring } from "framer-motion";
import { useEffect, useState } from "react";
import { type CursorKind, cursorKindFor } from "@/lib/motion";
import { useMotionEnabled } from "./use-motion";

const RING: Record<CursorKind, { scale: number; opacity: number }> = {
  default: { scale: 1, opacity: 0.55 },
  link: { scale: 1.5, opacity: 0.8 },
  external: { scale: 1.9, opacity: 0.9 },
  project: { scale: 2.6, opacity: 0.6 },
  text: { scale: 0.6, opacity: 0 },
};

/**
 * A progressive-enhancement cursor: a small dot and a trailing ring, drawn ABOVE the real cursor, never instead of it.
 * The browser's own cursor, text selection, inputs and focus behaviour are untouched (this layer ignores the pointer),
 * and it steps aside over text fields. Mouse only: not rendered on touch devices or for reduced motion.
 */
export function CustomCursor() {
  const enabled = useMotionEnabled({ finePointer: true });
  const [kind, setKind] = useState<CursorKind>("default");
  const [visible, setVisible] = useState(false);
  const [down, setDown] = useState(false);
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const ringX = useSpring(x, { stiffness: 420, damping: 38, mass: 0.6 });
  const ringY = useSpring(y, { stiffness: 420, damping: 38, mass: 0.6 });

  useEffect(() => {
    if (!enabled) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x.set(e.clientX);
      y.set(e.clientY);
      setVisible(true);
    };
    const onOver = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      const a = el.closest("a[href]") as HTMLAnchorElement | null;
      setKind(
        cursorKindFor({
          tag: el.tagName,
          dataCursor: el.closest("[data-cursor]")?.getAttribute("data-cursor"),
          anchorHref: a?.getAttribute("href"),
          anchorTarget: a?.getAttribute("target"),
          anchorHost: a?.host,
          role: el.closest("[role]")?.getAttribute("role"),
          editable: (el as HTMLElement).isContentEditable,
          pageHost: location.host,
        }),
      );
    };
    const hide = () => setVisible(false);
    const press = () => setDown(true);
    const release = () => setDown(false);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointerup", release, { passive: true });
    document.documentElement.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      document.documentElement.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
    };
  }, [enabled, x, y]);

  if (!enabled) return null;
  const ring = RING[kind];
  const show = visible && kind !== "text";
  return (
    <div
      aria-hidden="true"
      data-cursor-layer
      className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
    >
      <m.div
        className="border-accent absolute top-0 left-0 -mt-4 -ml-4 flex h-8 w-8 items-center justify-center rounded-full border"
        style={{ x: ringX, y: ringY }}
        animate={{
          scale: down ? ring.scale * 0.8 : ring.scale,
          opacity: show ? ring.opacity : 0,
        }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        {kind === "external" && (
          <span className="text-accent text-[10px] leading-none">↗</span>
        )}
      </m.div>
      <m.div
        className="bg-accent absolute top-0 left-0 -mt-[3px] -ml-[3px] h-1.5 w-1.5 rounded-full"
        style={{ x, y }}
        animate={{ opacity: show ? 1 : 0 }}
        transition={{ duration: 0.12 }}
      />
    </div>
  );
}
