"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { classifyLink, isOptedOut, resolveSession } from "@/lib/analytics/client-core";

const VID_KEY = "mt_vid";
const SID_KEY = "mt_sid";
const PAGEVIEW = "/api/analytics/pageview";
const EVENT = "/api/analytics/event";

const uuid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

/** Fire-and-forget: sendBeacon survives page unloads and never blocks navigation; fetch+keepalive is the fallback. */
function send(url: string, data: unknown) {
  try {
    const body = JSON.stringify(data);
    if (navigator.sendBeacon?.(url, new Blob([body], { type: "application/json" })))
      return;
    void fetch(url, {
      method: "POST",
      body,
      keepalive: true,
      headers: { "Content-Type": "application/json" },
    }).catch(() => {});
  } catch {
    /* analytics must never throw into the page */
  }
}

type State = {
  off: boolean;
  vid: string;
  sid: string;
  pvid: string | null;
  path: string;
  activeMs: number;
  visibleSince: number | null;
  first: boolean;
};

/** Anonymous first-party analytics. See /privacy for exactly what is collected. */
export function Tracker() {
  const pathname = usePathname();
  const st = useRef<State>({
    off: false,
    vid: "",
    sid: "",
    pvid: null,
    path: "",
    activeMs: 0,
    visibleSince: null,
    first: true,
  });

  // Identity: a random visitor id (kept in this browser) and a session id that restarts after 30 idle minutes.
  const identify = () => {
    const s = st.current;
    const now = Date.now();
    try {
      s.vid = localStorage.getItem(VID_KEY) || "";
      if (!s.vid) localStorage.setItem(VID_KEY, (s.vid = uuid()));
      const stored = JSON.parse(localStorage.getItem(SID_KEY) || "null");
      const r = resolveSession(stored, now, uuid);
      s.sid = r.id;
      localStorage.setItem(SID_KEY, JSON.stringify({ id: r.id, last: now }));
    } catch {
      s.vid ||= uuid(); // storage blocked: fall back to ids that live only for this page load
      s.sid ||= uuid();
    }
  };

  const enter = (path: string) => {
    const s = st.current;
    identify();
    s.pvid = uuid();
    s.path = path;
    s.activeMs = 0;
    s.visibleSince = document.visibilityState === "visible" ? Date.now() : null;
    send(PAGEVIEW, {
      kind: "enter",
      pvid: s.pvid,
      sid: s.sid,
      vid: s.vid,
      path,
      referrer: s.first ? document.referrer : "",
      touch: navigator.maxTouchPoints > 1,
    });
    s.first = false;
  };

  const leave = () => {
    const s = st.current;
    if (!s.pvid) return;
    const active = s.activeMs + (s.visibleSince ? Date.now() - s.visibleSince : 0);
    s.activeMs = active;
    s.visibleSince = null;
    send(PAGEVIEW, { kind: "leave", pvid: s.pvid, sid: s.sid, durationMs: active }); // cumulative; the server keeps the maximum
  };

  useEffect(() => {
    const s = st.current;
    s.off = isOptedOut({
      doNotTrack: navigator.doNotTrack,
      globalPrivacyControl: (navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl,
    });
    if (s.off) return;

    const onVisibility = () => {
      if (!s.pvid) return;
      if (document.visibilityState === "hidden") return leave();
      const before = s.sid;
      s.visibleSince = Date.now();
      identify();
      if (s.sid !== before) enter(s.path); // came back after 30+ minutes: a new session starts on this page
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.(
        "a[href]",
      ) as HTMLAnchorElement | null;
      if (!a || !s.sid) return;
      const ev = classifyLink(a.getAttribute("href"), location.href, {
        track: a.dataset.track,
        trackProject: a.dataset.trackProject,
      });
      if (ev)
        send(EVENT, {
          name: ev.name,
          sid: s.sid,
          vid: s.vid,
          path: location.pathname,
          project: ev.project,
          host: ev.host,
        });
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", leave);
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true); // middle-click opens in a new tab
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handlers read everything from the ref
  }, []);

  useEffect(() => {
    const s = st.current;
    if (s.off) return;
    if (s.pvid) leave(); // finish the previous page before starting this one
    enter(pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per route change
  }, [pathname]);

  return null;
}
