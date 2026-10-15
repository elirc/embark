/** Primary navigation (header) and footer links. */
export const PRIMARY_NAV = [
  { href: "/learn", label: "Learn" },
  { href: "/studio", label: "Studio" },
  { href: "/practice", label: "Practice" },
  { href: "/projects", label: "Projects" },
  { href: "/challenges", label: "Challenges" },
  { href: "/playground", label: "Playground" },
  { href: "/reference", label: "Reference" },
  { href: "/dashboard", label: "Dashboard" },
] as const;

export const FOOTER_NAV = [
  { href: "/pricing", label: "Pricing" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

/** True when `pathname` is `href` or below it. */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
