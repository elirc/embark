"use client";

/**
 * The header's account area (SPEC 5.16): "Log in" / "Sign up" for guests, a user menu
 * (Dashboard, Settings, Log out) when signed in. Mounting it also boots the account on every
 * page: it asks who is signed in and starts progress sync (lib/progress/sync.ts).
 *
 * Milestone 12 (performance): the sync engine is loaded with `import()` from the boot effect,
 * so it (IndexedDB access, merge rules, the progress store) is not part of any page's first load.
 *
 * Sync regression fix (milestone 12): evaluating this module marks the boot as coming
 * (`window.__hoistAccountBoot`, see lib/progress/boot-signal.ts) before any component effect
 * runs, so a signed-in device's first reads (a workspace's saved code, progress) wait for the
 * account's data even though the engine itself arrives later. The import starts in the first
 * effect, not on idle. The mark is a plain global so this file imports nothing new.
 */
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { MENU_ITEM_HIGHLIGHT } from "@/components/ui/menu";
import { ApiError, useAuth } from "@/lib/auth/client";
import { useOnlineStatus } from "@/lib/offline/use-online-status";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0]![0], parts.at(-1)![0]] : [parts[0]?.[0]];
  return letters.join("").toUpperCase() || "?";
}

const loadSync = () => import("@/lib/progress/sync");

if (typeof window !== "undefined") window.__hoistAccountBoot ??= Date.now();

function useBoot() {
  useEffect(() => {
    void loadSync().then((sync) => sync.bootAccount());
  }, []);
}

function useLogOut() {
  const router = useRouter();
  return async () => {
    try {
      await (await loadSync()).logOut();
    } catch (error) {
      // Offline: nothing was logged out or forgotten, so stay where the learner is.
      if (error instanceof ApiError && error.status === 0) return;
    }
    router.push("/");
    router.refresh();
  };
}

/** Desktop header (lg and up). */
export function AuthLinks() {
  useBoot();
  const { status, user } = useAuth();
  const doLogOut = useLogOut();
  const online = useOnlineStatus();

  // "offline": signed in on this device, the session just cannot be checked right now.
  if ((status === "user" || status === "offline") && user) {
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
          <span className="max-w-32 truncate" title={user.displayName}>
            {user.displayName}
          </span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className="z-50 min-w-48 rounded-card border border-border bg-surface p-1 text-foreground shadow-lg"
          >
            {/* The full name (the button truncates it), then the email. */}
            <DropdownMenu.Label className="max-w-72 px-2 py-1">
              <span className="block text-sm font-medium break-words">{user.displayName}</span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </DropdownMenu.Label>
            {[
              { href: "/dashboard", label: "Dashboard" },
              { href: "/settings", label: "Settings" },
            ].map((item) => (
              <DropdownMenu.Item key={item.href} asChild>
                <Link
                  href={item.href}
                  className={`block rounded-control px-2 py-2 text-sm outline-none ${MENU_ITEM_HIGHLIGHT}`}
                >
                  {item.label}
                </Link>
              </DropdownMenu.Item>
            ))}
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item
              onSelect={() => void doLogOut()}
              disabled={!online}
              className={`cursor-pointer rounded-control px-2 py-2 text-sm outline-none data-[disabled]:cursor-not-allowed data-[disabled]:text-muted ${MENU_ITEM_HIGHLIGHT}`}
            >
              {online ? "Log out" : "Log out (needs a connection)"}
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
  const online = useOnlineStatus();
  // "offline": signed in on this device, the session just cannot be checked right now.
  if ((status === "user" || status === "offline") && user) {
    return (
      <div className="flex flex-col gap-2">
        <p className="truncate text-sm text-muted">Signed in as {user.displayName}</p>
        <Link href="/settings" onClick={onNavigate} className={buttonClasses("secondary", "md")}>
          Settings
        </Link>
        <button
          type="button"
          className={buttonClasses("ghost", "md")}
          disabled={!online}
          onClick={() => {
            onNavigate();
            void doLogOut();
          }}
        >
          {online ? "Log out" : "Log out (needs a connection)"}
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
