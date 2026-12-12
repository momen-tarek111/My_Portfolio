"use client";

import { useId, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { withThemeTransition } from "@/lib/theme-transition";
import { IconButton } from "./button";

const subscribe = () => () => {};

/** Sun/moon morph: the moon's mask circle slides across the sun; rays scale out. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const maskId = useId();
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const isDark = !mounted || resolvedTheme !== "light";

  return (
    <IconButton
      variant="secondary"
      label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        withThemeTransition(() => setTheme(isDark ? "light" : "dark"), {
          x: r.left + r.width / 2,
          y: r.top + r.height / 2,
        });
      }}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="h-5 w-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      >
        <mask id={maskId}>
          <rect x="0" y="0" width="24" height="24" fill="#fff" />
          <circle
            cx={isDark ? 16 : 30}
            cy={isDark ? 8 : 0}
            r="6"
            fill="#000"
            className="transition-all duration-500 motion-reduce:transition-none"
          />
        </mask>
        <circle
          cx="12"
          cy="12"
          r={isDark ? 7 : 4.5}
          fill="currentColor"
          stroke="none"
          mask={`url(#${maskId})`}
          className="transition-all duration-500 motion-reduce:transition-none"
        />
        <g
          className="origin-center transition-all duration-500 motion-reduce:transition-none"
          style={{
            opacity: isDark ? 0 : 1,
            transform: `scale(${isDark ? 0.5 : 1})`,
            transformOrigin: "12px 12px",
          }}
        >
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </g>
      </svg>
    </IconButton>
  );
}
