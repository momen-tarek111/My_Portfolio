/**
 * First-visit boot sequence (spec §11). Pure and client-safe: what the lines say, when each appears, and the
 * rules for when the intro may run. Nothing here hardcodes the availability status: it is passed in (or omitted).
 *
 * Rules from the spec: first visit only, 1 to 2 seconds, skippable, never blocks navigation unnecessarily,
 * storage controlled, disabled for reduced motion, never on every page load.
 */
export const BOOT_KEY = "mt:boot:v1"; // bump the suffix to show the intro again to everyone

export type BootLine = { kind: "cmd" | "out"; text: string };

export const BOOT_TIMING = {
  cmdMs: 170, // delay before a command line appears
  outMs: 110, // delay before its output appears
  holdMs: 320, // pause on the finished screen
  exitMs: 550, // wipe-out duration (keep in sync with .boot-overlay in globals.css)
  failsafeMs: 4000, // CSS-only fallback that removes the overlay if scripts never take over
} as const;

/** "Momen Tarek" -> "momen-tarek" (the spec's whoami output). */
export const identitySlug = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "visitor";

export function bootLines(o: { name: string; title: string; status?: string | null }): BootLine[] {
  const lines: BootLine[] = [
    { kind: "cmd", text: "initializing portfolio..." },
    { kind: "cmd", text: "loading identity..." },
    { kind: "cmd", text: "loading systems..." },
    { kind: "cmd", text: "whoami" },
    { kind: "out", text: identitySlug(o.name) },
    { kind: "cmd", text: "role" },
    { kind: "out", text: o.title },
  ];
  const status = o.status?.trim();
  if (status) lines.push({ kind: "cmd", text: "status" }, { kind: "out", text: status });
  return lines;
}

/** Cumulative appearance time of each line in ms, and the total until the exit begins. */
export function bootSchedule(lines: BootLine[]) {
  let t = 0;
  const at = lines.map((l) => (t += l.kind === "cmd" ? BOOT_TIMING.cmdMs : BOOT_TIMING.outMs));
  return { at, total: t + BOOT_TIMING.holdMs };
}

export type BootEnv = { pathname: string; reducedMotion: boolean; seen: boolean; storageOk: boolean };

/** Home page only, never for reduced motion, never twice, and not when storage is unusable (it could not be remembered). */
export function shouldBoot(e: BootEnv) {
  return e.pathname === "/" && !e.reducedMotion && !e.seen && e.storageOk;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;
export function hasSeenBoot(s: { local: StorageLike; session: StorageLike }) {
  try {
    return Boolean(s.local.getItem(BOOT_KEY) || s.session.getItem(BOOT_KEY));
  } catch {
    return true; // unreadable storage: do not risk repeating the intro
  }
}
export function markBootSeen(s: { local: StorageLike; session: StorageLike }) {
  for (const st of [s.local, s.session]) {
    try {
      st.setItem(BOOT_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  }
}

/**
 * Tiny inline script, run before first paint, that arms the overlay by setting data-boot="pending" on <html>.
 * The overlay is hidden by CSS unless that attribute is present, so without JavaScript nothing is ever covered.
 * (When the Phase 17 Content-Security-Policy is added this script needs the request nonce.)
 */
export const BOOT_GATE_SCRIPT = `(function(){try{if(location.pathname!=="/")return;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;var k=${JSON.stringify(BOOT_KEY)};if(localStorage.getItem(k)||sessionStorage.getItem(k))return;localStorage.setItem("mt:probe","1");localStorage.removeItem("mt:probe");document.documentElement.setAttribute("data-boot","pending")}catch(e){}})();`;
