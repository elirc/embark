"use client";

import { usePathname } from "next/navigation";
import { IntentLink } from "@/components/ui/IntentLink";
import { isActive, PRIMARY_NAV } from "./nav";

const ACTIVE = {
  // The header row: an accent underline under the current section.
  bar: "text-foreground underline decoration-accent decoration-2 underline-offset-8",
  // The mobile drawer's list: a filled row with an accent bar on its left edge.
  drawer: "bg-surface text-foreground shadow-[inset_3px_0_0_var(--hoist-accent)]",
} as const;

/**
 * Header navigation; marks the current section with aria-current. Milestone 12 (performance
 * round 2): links prefetch on intent (hover, focus, touch), not as soon as the header is in view.
 */
export function NavLinks({
  className = "",
  linkClassName = "",
  variant = "bar",
  onNavigate,
}: {
  className?: string;
  linkClassName?: string;
  /** "bar": the desktop header row. "drawer": the stacked list in the mobile menu. */
  variant?: keyof typeof ACTIVE;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <ul className={className}>
      {PRIMARY_NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href}>
            <IntentLink
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={`block rounded-control px-3 py-2 text-sm font-medium hover:bg-surface ${
                active ? ACTIVE[variant] : "text-muted hover:text-foreground"
              } ${linkClassName}`}
            >
              {item.label}
            </IntentLink>
          </li>
        );
      })}
    </ul>
  );
}
