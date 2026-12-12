export type NavItem = {
  label: string;
  href: string;
  external?: boolean;
  /** id of a section: if it is on the current page the header scrolls to it smoothly, otherwise it opens `href`. */
  target?: string;
};

export const navItems: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "Projects", href: "/projects" },
  { label: "Experience", href: "/experience" },
  { label: "About", href: "/about" },
  { label: "Education", href: "/about#education", target: "education" },
  { label: "Certificates", href: "/certificates"},
  { label: "Contact", href: "/contact" },
  { label: "CV", href: "/resume" },
];
