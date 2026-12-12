"use client";

import { useEffect } from "react";

const ATTR = "data-tap";
const HOLD_MS = 1100;

/**
 * Touch devices have no hover, so cards, skill tiles and buttons would show no feedback. On a finger tap this marks the
 * tapped element (and the `group` containers around it) with data-tap, which the `hover:` and `group-hover:` styles
 * treat like :hover (see the custom variant in globals.css). Scrolling cancels it. Mouse users are not affected.
 */
export function TapFeedback() {
  useEffect(() => {
    let marked: Element[] = [];
    let timer: number | undefined;
    const clear = () => {
      window.clearTimeout(timer);
      for (const el of marked) el.removeAttribute(ATTR);
      marked = [];
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      clear();
      const t = e.target;
      if (!(t instanceof Element)) return;
      const els: Element[] = [];
      const own = t.closest("a, button, li, article, [role='button']");
      if (own) els.push(own);
      for (let p: Element | null = own ?? t; p; p = p.parentElement)
        if (p.classList.contains("group")) els.push(p);
      for (const el of els) el.setAttribute(ATTR, "");
      marked = els;
    };
    const onUp = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(clear, HOLD_MS);
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerup", onUp, { passive: true });
    // the browser took the gesture for scrolling: no feedback
    document.addEventListener("pointercancel", clear, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", clear);
      clear();
    };
  }, []);
  return null;
}
