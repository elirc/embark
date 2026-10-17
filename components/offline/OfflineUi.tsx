"use client";

/**
 * Offline support mounted once in the root layout (SPEC 5.18):
 * - registers the service worker (lib/offline/register.ts) once the page has settled (below);
 * - shows a quiet banner while the browser is offline, worded for the page type ("this lesson
 *   still works"), except on /offline, whose own heading already says so;
 * - shows an "Update available" notice when a new worker is waiting; Reload applies it.
 *
 * Both messages are polite live regions: they inform without moving focus. They stick just below
 * the sticky header, so a learner who goes offline while scrolled down still sees the banner.
 */
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { registerServiceWorker, warmCurrentPage } from "@/lib/offline/register";
import { useOnlineStatus } from "@/lib/offline/use-online-status";

/**
 * Milestone 12 (performance round 2): when to register the service worker. Installing it fetches
 * every resource the page has loaded a second time (to cache it), and its first activation runs
 * while the page is still starting; registered straight after hydration, it competed with the
 * editor's own download and start-up for the network and the main thread. Now it waits for the
 * `load` event, at least this long after navigation, and then an idle period. The first visit is
 * still offline-ready (everything loaded so far is cached when the worker takes control, now
 * including the editor), just a few seconds later.
 */
export const REGISTER_AFTER_MS = 4000;

/** Run `callback` once the page has loaded, `REGISTER_AFTER_MS` has passed and the browser is idle. */
export function whenSettled(callback: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let idle: number | undefined;
  const start = () => {
    timer = setTimeout(
      () => {
        if (typeof window.requestIdleCallback === "function") {
          idle = window.requestIdleCallback(callback, { timeout: 2000 });
        } else {
          callback();
        }
      },
      Math.max(0, REGISTER_AFTER_MS - performance.now()),
    );
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
  return () => {
    window.removeEventListener("load", start);
    clearTimeout(timer);
    if (idle !== undefined) window.cancelIdleCallback?.(idle);
  };
}

/** What keeps working offline on the current route. */
export function offlineSubject(pathname: string | null): string | null {
  if (!pathname) return null;
  if (pathname.startsWith("/lessons/")) return "this lesson";
  if (/^\/projects\/[^/]+\/build/.test(pathname)) return "this project";
  if (/^\/challenges\/[^/]+/.test(pathname)) return "this challenge";
  if (pathname.startsWith("/playground")) return "the playground";
  if (pathname.startsWith("/review")) return "this review session";
  return null;
}

/** The /offline page explains being offline itself; a banner above it would repeat it. */
export function showsOfflineBanner(pathname: string | null): boolean {
  return pathname !== "/offline";
}

export function offlineMessage(pathname: string | null): string {
  const subject = offlineSubject(pathname);
  return subject
    ? `You're offline. ${subject[0]!.toUpperCase()}${subject.slice(1)} still works, and your progress is saved on this device.`
    : "You're offline. Pages you have already visited still work, and your progress is saved on this device.";
}

export function OfflineUi() {
  const online = useOnlineStatus();
  const pathname = usePathname();
  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(
    () =>
      whenSettled(() => {
        void registerServiceWorker({
          onUpdateReady(apply) {
            setApplyUpdate(() => apply);
            setDismissed(false);
          },
        });
      }),
    [],
  );

  // Client-side navigations fetch no HTML, so ask the worker to cache each new page's document.
  const warmedPath = useRef<string | null>(null);
  useEffect(() => {
    if (warmedPath.current === null || warmedPath.current === pathname) {
      warmedPath.current = pathname; // the first page is warmed by registerServiceWorker
      return;
    }
    warmedPath.current = pathname;
    warmCurrentPage({ includePage: true });
  }, [pathname]);

  const banner = !online && showsOfflineBanner(pathname);
  const update = applyUpdate !== null && !dismissed;
  if (!banner && !update) return null;
  // top-16: the header is exactly h-16 (border included), so the banner sits right under it.
  return (
    <div className="sticky top-16 z-30">
      {banner ? (
        <div
          role="status"
          data-testid="offline-banner"
          className="border-b border-border bg-surface px-4 py-2 text-center text-sm text-foreground"
        >
          {offlineMessage(pathname)}
        </div>
      ) : null}
      {applyUpdate && update ? (
        <div
          role="status"
          data-testid="update-notice"
          className="flex flex-wrap items-center justify-center gap-2 border-b border-border bg-surface px-4 py-2 text-sm text-foreground"
        >
          <span>A new version of Hoist is ready.</span>
          <Button size="sm" onClick={applyUpdate}>
            Reload to update
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>
            Later
          </Button>
        </div>
      ) : null}
    </div>
  );
}
