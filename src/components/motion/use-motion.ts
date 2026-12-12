"use client";

import { useReducedMotion } from "framer-motion";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

function useMedia(query: string, server = false) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => server,
  );
}

/** A mouse-like pointer that can hover. False on touch devices and on the server, so effects stay off until proven. */
export const useFinePointer = () => useMedia("(hover: hover) and (pointer: fine)");

/**
 * True only on the client, for a visitor who hasn't asked for reduced motion, and (optionally) with a fine pointer.
 * On the server it is false, so the server HTML is the plain, fully visible version.
 */
export function useMotionEnabled({ finePointer = false } = {}) {
  const reduced = useReducedMotion();
  const fine = useFinePointer();
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  return mounted && !reduced && (!finePointer || fine);
}
