import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";
import { SearchButton } from "./SearchButton";
import { ThemeToggle } from "./ThemeToggle";

export function Wordmark() {
  return (
    <Link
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
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4">
        <Wordmark />
        <nav aria-label="Main" className="hidden lg:block">
          <NavLinks className="flex items-center gap-1" />
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <SearchButton />
          <ThemeToggle />
          <div className="hidden items-center gap-2 lg:flex">
            <Link href="/login" className={buttonClasses("ghost", "sm")}>
              Log in
            </Link>
            <Link href="/signup" className={buttonClasses("primary", "sm")}>
              Sign up
            </Link>
          </div>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
