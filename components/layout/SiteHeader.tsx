import { AuthLinks } from "@/components/auth/AuthLinks";
import { IntentLink } from "@/components/ui/IntentLink";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";
import { SearchButton } from "./SearchButton";
import { ThemeToggle } from "./ThemeToggle";

export function Wordmark() {
  return (
    // Milestone 12 (performance round 2): prefetched on intent, like the header's other links.
    <IntentLink
      href="/"
      className="flex shrink-0 items-center gap-2 rounded-control font-heading text-xl font-bold tracking-tight text-foreground"
    >
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="var(--hoist-accent)" />
        <path
          d="M10 23V9m12 14V9M10 16h12"
          stroke="var(--hoist-on-accent)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <span>Hoist</span>
    </IntentLink>
  );
}

export function SiteHeader() {
  // h-16 on the header itself, border included: the header is exactly 4rem tall, which the
  // offline banner (top-16) and the project workspace (100dvh - 4rem) rely on.
  return (
    <header className="sticky top-0 z-40 h-16 border-b border-border bg-background">
      <div className="mx-auto flex h-full max-w-7xl items-center gap-2 px-4 sm:gap-4">
        <Wordmark />
        <nav aria-label="Main" className="hidden xl:block">
          <NavLinks className="flex items-center gap-1" />
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <SearchButton />
          <ThemeToggle />
          <div className="hidden items-center gap-2 xl:flex">
            <AuthLinks />
          </div>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
