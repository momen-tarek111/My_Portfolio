"use client";

import { useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { setSectionVisible } from "@/lib/admin/home-actions";

/** Visibility switch for one Home section. Saves immediately; rolls back if the save fails. */
export function SectionToggle({
  sectionKey,
  title,
  visible,
  locked,
}: {
  sectionKey: string;
  title: string;
  visible: boolean;
  locked?: boolean;
}) {
  const [on, setOn] = useState(visible);
  const [pending, start] = useTransition();
  const { toast } = useToast();

  if (locked)
    return (
      <span className="text-muted hidden font-mono text-xs sm:inline">
        Always visible
      </span>
    );

  function flip() {
    const next = !on;
    setOn(next);
    start(async () => {
      const res = await setSectionVisible(sectionKey, next);
      if (!res.ok) {
        setOn(!next);
        toast(res.message ?? "Couldn't update the section.", "error");
      } else toast(`${title} is now ${next ? "visible" : "hidden"}.`, "success");
    });
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`${title} visible on the home page`}
      disabled={pending}
      onClick={flip}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:opacity-60 ${on ? "bg-accent border-accent" : "bg-bg border-line"}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-4.5 w-4.5 rounded-full transition-transform ${on ? "bg-on-accent translate-x-5" : "bg-muted translate-x-0"}`}
      />
    </button>
  );
}
