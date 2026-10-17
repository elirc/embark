import Link from "next/link";
import { FOOTER_NAV } from "./nav";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>Hoist: learn JavaScript by building.</p>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {FOOTER_NAV.map((item) => (
              <li key={item.href}>
                {/* Milestone 12 (performance round 2): footer pages are rarely next, so they are
                    not prefetched when the footer scrolls into view. Each link is at least
                    24 px tall (WCAG 2.5.8) and pulled out by its padding so the text stays put. */}
                <Link
                  href={item.href}
                  prefetch={false}
                  className="-mx-1.5 inline-flex min-h-6 items-center rounded-control px-1.5 py-0.5 underline-offset-4 hover:bg-surface hover:text-foreground hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
