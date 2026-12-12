"use client";

import dynamic from "next/dynamic";
import {
  Component,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils/cn";
import { chooseQuality, type Quality } from "@/lib/universe";
import type { GlobeSkill } from "@/lib/skill-globe";
import { StaticUniverse } from "./static-universe";

const Universe = dynamic(() => import("./developer-universe"), { ssr: false });

class Boundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const noop = () => () => {};

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** `force`: the visitor asked for the animation, so reduced-motion, data-saver and low-power hints are ignored. */
function detect(force = false): Quality {
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return chooseQuality({
    reducedMotion: !force && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    saveData: !force && nav.connection?.saveData === true,
    webgl: hasWebGL(),
    cores: force ? undefined : nav.hardwareConcurrency,
    memoryGb: force ? undefined : nav.deviceMemory,
    coarsePointer: window.matchMedia("(pointer: coarse)").matches,
    width: window.innerWidth,
  });
}

/**
 * Hero visual. Server HTML is the static SVG, so the page is complete without JS or WebGL. After hydration and an
 * idle moment, capable devices lazy-load the 3D scene, which fades in over the SVG once it renders its first frame.
 * Any failure leaves the SVG in place.
 */
export function HeroVisual({
  skills,
  className,
}: {
  skills: GlobeSkill[];
  className?: string;
}) {
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const [quality, setQuality] = useState<Quality>("static");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [canForce, setCanForce] = useState(false);

  useEffect(() => {
    if (!mounted) return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
    };
    const go = () => {
      const q = detect();
      setQuality(q);
      // still version only because of a setting or a weak device (WebGL itself works): offer a play button
      setCanForce(q === "static" && detect(true) !== "static");
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(go, { timeout: 2000 });
      return () =>
        (
          window as Window & { cancelIdleCallback?: (n: number) => void }
        ).cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(go, 600);
    return () => window.clearTimeout(id);
  }, [mounted]);

  const show3d = quality !== "static" && !failed;
  if (skills.length === 0) return null;
  return (
    <div
      className={cn("relative mx-auto aspect-square w-full max-w-[34rem]", className)}
      data-universe={show3d ? (ready ? "3d" : "loading") : "static"}
    >
      <StaticUniverse
        skills={skills}
        className={cn(
          "absolute inset-0 h-full w-full transition-opacity duration-700",
          ready && show3d ? "opacity-0" : "opacity-100",
        )}
      />
      {show3d && (
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-700",
            ready ? "opacity-100" : "opacity-0",
          )}
        >
          <Boundary onError={() => setFailed(true)}>
            <Universe
              quality={quality}
              skills={skills}
              onReady={() => setReady(true)}
              onFail={() => setFailed(true)}
            />
          </Boundary>
        </div>
      )}
      {canForce && quality === "static" && (
        <button
          type="button"
          onClick={() => {
            setQuality(detect(true));
            setCanForce(false);
          }}
          className="border-line bg-bg/80 text-muted hover:border-accent hover:text-accent absolute right-2 bottom-2 z-10 inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs backdrop-blur transition-colors"
        >
          <span aria-hidden="true">▶</span> Play 3D animation
        </button>
      )}
    </div>
  );
}
