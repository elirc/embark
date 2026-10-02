"use client";

/**
 * The header's account area (SPEC 5.16): "Log in" / "Sign up" for guests, a user menu
 * (Dashboard, Settings, Log out) when signed in. Mounting it also boots the account on every
 * page: it asks who is signed in and starts progress sync (lib/progress/sync.ts).
 */
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth/client";
import { bootAccount, logOut } from "@/lib/progress/sync";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0]![0], parts.at(-1)![0]] : [parts[0]?.[0]];
  return letters.join("").toUpperCase() || "?";
}

function useBoot() {
  useEffect(() => {
    void bootAccount();
  }, []);
}

function useLogOut() {
  const router = useRouter();
  return async () => {
    try {
      await logOut();
    } finally {
      router.push("/");
      router.refresh();
    }
  };
}

/** Desktop header (lg and up). */
export function AuthLinks() {
  useBoot();
  const { status, user } = useAuth();
  const doLogOut = useLogOut();

  if (status === "user" && user) {
    return (
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          className="inline-flex h-10 items-center gap-2 rounded-control px-2 text-sm font-medium text-foreground hover:bg-surface"
          aria-label={`Account menu for ${user.displayName}`}
          data-testid="user-menu"
        >
          <span
            aria-hidden
            className="inline-flex h-8 w-8 items-center justify-center rounded-pill bg-accent text-xs font-bold text-on-accent"
          >
            {initials(user.displayName)}
          </span>
          <span className="max-w-32 truncate">{user.displayName}</span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className="z-50 min-w-48 rounded-card border border-border bg-surface p-1 text-foreground shadow-lg"
          >
            <DropdownMenu.Label className="truncate px-2 py-1 text-xs text-muted">
              {user.email}
            </DropdownMenu.Label>
            {[
              { href: "/dashboard", label: "Dashboard" },
              { href: "/settings", label: "Settings" },
            ].map((item) => (
              <DropdownMenu.Item key={item.href} asChild>
                <Link
                  href={item.href}
                  className="block rounded-control px-2 py-2 text-sm outline-none data-[highlighted]:bg-background"
                >
                  {item.label}
                </Link>
              </DropdownMenu.Item>
            ))}
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item
              onSelect={() => void doLogOut()}
              className="cursor-pointer rounded-control px-2 py-2 text-sm outline-none data-[highlighted]:bg-background"
            >
              Log out
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    );
  }

  // Guests (and the moment before we know): invisible while loading so a signed-in learner
  // never sees "Log in" flash.
  const loading = status === "loading";
  return (
    <div
      className={`flex items-center gap-2 ${loading ? "invisible" : ""}`}
      aria-hidden={loading || undefined}
    >
      <Link
        href="/login"
        className={buttonClasses("ghost", "sm")}
        tabIndex={loading ? -1 : undefined}
      >
        Log in
      </Link>
      <Link
        href="/signup"
        className={buttonClasses("primary", "sm")}
        tabIndex={loading ? -1 : undefined}
      >
        Sign up
      </Link>
    </div>
  );
}

/** Inside the mobile drawer. */
export function MobileAuthLinks({ onNavigate }: { onNavigate: () => void }) {
  const { status, user } = useAuth();
  const doLogOut = useLogOut();
  if (status === "user" && user) {
    return (
      <div className="flex flex-col gap-2">
        <p className="truncate text-sm text-muted">Signed in as {user.displayName}</p>
        <Link href="/settings" onClick={onNavigate} className={buttonClasses("secondary", "md")}>
          Settings
        </Link>
        <button
          type="button"
          className={buttonClasses("ghost", "md")}
          onClick={() => {
            onNavigate();
            void doLogOut();
          }}
        >
          Log out
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Link href="/login" onClick={onNavigate} className={buttonClasses("secondary", "md")}>
        Log in
      </Link>
      <Link href="/signup" onClick={onNavigate} className={buttonClasses("primary", "md")}>
        Sign up
      </Link>
    </div>
  );
}
