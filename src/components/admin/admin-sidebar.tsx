"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { IconButton } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

type Item = { label: string; href?: string };
const groups: { title?: string; items: Item[] }[] = [
  { items: [{ label: "Dashboard", href: "/admin" }] },
  {
    title: "Content",
    items: [
      { label: "Home page", href: "/admin/home" },
      { label: "Availability", href: "/admin/availability" },
      { label: "Projects", href: "/admin/projects" },
      { label: "Experience", href: "/admin/experience" },
      { label: "Skills", href: "/admin/skills" },
      { label: "Education", href: "/admin/education" },
      { label: "Certificates", href: "/admin/certificates" },
      { label: "Site settings", href: "/admin/settings" },
    ],
  },
  {
    title: "Media",
    items: [
      { label: "Media Library", href: "/admin/media" },
      { label: "Resume", href: "/admin/resume" },
    ],
  },
  {
    title: "Communication",
    items: [
      { label: "Messages", href: "/admin/messages" },
      { label: "Subscribers", href: "/admin/subscribers" },
    ],
  },
  { title: "Insights", items: [{ label: "Analytics", href: "/admin/analytics" }] },
];

const active = (path: string, href: string) =>
  href === "/admin" ? path === href : path === href || path.startsWith(href + "/");

function Nav({ onNavigate, unread = 0 }: { onNavigate?: () => void; unread?: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="space-y-6 text-sm">
      {groups.map((g, i) => (
        <div key={i}>
          {g.title && <p className="text-muted mb-2 px-3 font-mono text-xs">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.label}>
                {it.href ? (
                  <Link
                    href={it.href}
                    onClick={onNavigate}
                    aria-current={active(pathname, it.href) ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between rounded-md px-3 py-2 transition-colors",
                      active(pathname, it.href)
                        ? "bg-bg-2 text-accent"
                        : "text-muted hover:bg-bg-2 hover:text-fg",
                    )}
                  >
                    {it.label}
                    {it.href === "/admin/messages" && unread > 0 && (
                      <span className="bg-accent text-on-accent rounded-full px-2 py-0.5 font-mono text-xs">
                        {unread > 99 ? "99+" : unread}
                        <span className="sr-only"> unread</span>
                      </span>
                    )}
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className="text-muted/50 flex cursor-not-allowed items-center justify-between rounded-md px-3 py-2"
                  >
                    {it.label}
                    <span className="font-mono text-[10px]">soon</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AdminSidebar({ unread = 0 }: { unread?: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="border-line bg-bg sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4 md:hidden">
        <IconButton
          variant="secondary"
          label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="admin-drawer"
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
        <span className="font-mono text-sm">admin</span>
      </div>
      <div
        id="admin-drawer"
        hidden={!open}
        className="border-line bg-bg border-b p-4 md:hidden"
      >
        <Nav onNavigate={() => setOpen(false)} unread={unread} />
      </div>
      <aside className="border-line bg-bg hidden w-60 shrink-0 border-r p-4 md:block">
        <p className="mb-6 px-3 font-mono text-sm font-medium">admin</p>
        <Nav unread={unread} />
      </aside>
    </>
  );
}
