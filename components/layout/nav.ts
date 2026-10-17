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

// The engineering handbook (docs/ at /handbook) is for engineers, not learners, and the header
// row has about 30 px to spare at the xl breakpoint, so it lives in the footer.
export const FOOTER_NAV = [
  { href: "/handbook", label: "Handbook" },
  { href: "/pricing", label: "Pricing" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

/** True when `pathname` is `href` or below it. */
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
