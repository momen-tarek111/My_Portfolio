"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { navItems, type NavItem } from "@/config/nav";
import { siteConfig } from "@/config/site";
import { AvailabilityBadge } from "@/components/ui/availability-badge";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { Availability } from "@/lib/availability";
import { IconButton } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

function subscribeScroll(cb: () => void) {
  window.addEventListener("scroll", cb, { passive: true });
  return () => window.removeEventListener("scroll", cb);
}
const useScrolled = () =>
  useSyncExternalStore(
    subscribeScroll,
    () => window.scrollY > 24,
    () => false,
  );

export function SiteNav({
  availability = null,
}: {
  availability?: Pick<Availability, "label" | "tone"> | null;
}) {
  const pathname = usePathname();
  const scrolled = useScrolled();
  const [open, setOpen] = useState(false);

  /** Section links scroll in place (smoothly, via CSS) when the section is on this page. */
  const go = (item: NavItem) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    setOpen(false);
    if (!item.target) return;
    const el = document.getElementById(item.target);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ block: "start" });
    window.history.replaceState(null, "", `#${item.target}`);
    el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  };

  const link = (active: boolean) =>
    cn(
      "rounded-md px-2 py-2 text-sm transition-colors hover:text-accent lg:px-3",
      active ? "text-accent" : "text-muted",
    );

  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-6">
      <div
        className={cn(
          "max-w-page mx-auto flex flex-col rounded-xl border transition-all duration-300 motion-reduce:transition-none",
          scrolled || open
            ? "border-line bg-bg/80 shadow-2 backdrop-blur-md"
            : "border-transparent bg-transparent",
        )}
      >
        <div className="flex h-14 items-center justify-between px-3 sm:px-4">
          <Link
            href="/"
            className="-my-3 inline-flex items-center py-3 font-mono text-sm font-medium whitespace-nowrap"
            onClick={() => setOpen(false)}
          >
            {siteConfig.name}
          </Link>
          {/* Header badge: full text from large screens; a dot (text in its tooltip and label) where space is tight,
              with the full text at the top of the mobile menu. */}
          {availability && (
            <>
              <span className="ml-3 hidden min-w-0 lg:block">
                <AvailabilityBadge
                  availability={availability}
                  compact
                  className="max-w-[18rem]"
                />
              </span>
              <span className="ml-3 flex lg:hidden">
                <AvailabilityBadge availability={availability} dot />
              </span>
            </>
          )}
          <span className="flex-1" />

          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={go(item)}
                aria-current={pathname === item.href ? "page" : undefined}
                className={link(pathname === item.href)}
              >
                {item.label}
              </Link>
            ))}
            <span className="ml-2">
              <ThemeToggle />
            </span>
          </nav>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <IconButton
              variant="secondary"
              label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((o) => !o)}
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
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </IconButton>
          </div>
        </div>

        <nav
          id="mobile-menu"
          aria-label="Mobile"
          hidden={!open}
          className="border-line flex flex-col gap-1 border-t p-3 lg:hidden"
        >
          {availability && (
            <div className="px-3 pb-2">
              <AvailabilityBadge availability={availability} compact />
            </div>
          )}
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={go(item)}
              aria-current={pathname === item.href ? "page" : undefined}
              className={cn(link(pathname === item.href), "py-3")}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
