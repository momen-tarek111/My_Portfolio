"use client";

import { m, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { MOTION } from "@/lib/motion";

/**
 * A short fade, rise and de-blur plus a thin accent line sweeping across the top when the visitor navigates to another page. It is skipped for the first page load
 * (the server HTML is shown as it is, nothing waits for JavaScript) and for reduced motion.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  // "Navigated" turns on the first time the path changes after load (derived during render, no refs).
  const [seen, setSeen] = useState(pathname);
  const [navigated, setNavigated] = useState(false);
  if (seen !== pathname) {
    setSeen(pathname);
    setNavigated(true);
  }
  return (
    <>
      {navigated && !reduced && <span key={`sweep-${pathname}`} className="route-sweep" aria-hidden="true" />}
      <m.div
        key={pathname}
        initial={navigated && !reduced ? { opacity: 0, y: 10, filter: "blur(4px)" } : false}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: MOTION.durationFast + 0.1, ease: MOTION.ease }}
      >
        {children}
      </m.div>
    </>
  );
}
