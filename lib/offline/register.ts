/**
 * Service worker registration from the page (SPEC 5.18).
 *
 * When it registers:
 * - production builds: always;
 * - development: only when `NEXT_PUBLIC_ENABLE_SW=1` was set for the dev server, or the page
 *   opted in with `localStorage["hoist:sw"] = "1"` (what the offline end-to-end test does).
 *   Development chunks change on every edit, so a worker nobody asked for would only make the
 *   shared dev server and the other end-to-end tests flaky. A development page that is not
 *   opted in unregisters any worker left behind and drops its caches.
 *
 * After registering it waits until the worker controls the page (the worker calls
 * `clients.claim()` on its first activation) and sends it the URLs this page already loaded, so
 * the very first lesson visit is offline-ready without a second load.
 *
 * Updates: a newly installed worker waits (no automatic `skipWaiting`). `onUpdateReady` receives
 * an `apply` function; the Update notice calls it when the learner confirms, which tells the
 * waiting worker to take over and reloads the page once it has.
 *
 * Progress made offline: lib/progress/sync.ts already queues every change in IndexedDB and
 * flushes on `online`; nothing here needs to do more than stay out of `/api/**`.
 */
import { swScriptUrl, warmableAssetUrls } from "./caching";

export const DEV_OPT_IN_KEY = "hoist:sw";

// Keep every resource this page loads visible to `warmCurrentPage` (the default buffer holds 250
// entries; a development page loads more than that before the worker controls it).
if (
  typeof performance !== "undefined" &&
  typeof performance.setResourceTimingBufferSize === "function"
) {
  performance.setResourceTimingBufferSize(2000);
}

export interface RegisterEnv {
  production: boolean;
  /** `NEXT_PUBLIC_ENABLE_SW === "1"`. */
  enabled: boolean;
  /** Development opt-in through localStorage. */
  optIn: boolean;
  supported: boolean;
}

export function shouldRegister(env: RegisterEnv): boolean {
  return env.supported && (env.production || env.enabled || env.optIn);
}

export function readRegisterEnv(): RegisterEnv {
  let optIn = false;
  try {
    optIn = window.localStorage.getItem(DEV_OPT_IN_KEY) === "1";
  } catch {
    optIn = false;
  }
  return {
    production: process.env.NODE_ENV === "production",
    enabled: process.env.NEXT_PUBLIC_ENABLE_SW === "1",
    optIn,
    supported: typeof navigator !== "undefined" && "serviceWorker" in navigator,
  };
}

export interface RegisterHandlers {
  /** A new version is installed and waiting; `apply` switches to it and reloads the page. */
  onUpdateReady?(apply: () => void): void;
}

/** Wait until a worker controls this page. */
function controlled(container: ServiceWorkerContainer): Promise<void> {
  if (container.controller) return Promise.resolve();
  return new Promise((resolve) => {
    container.addEventListener("controllerchange", () => resolve(), { once: true });
  });
}

/** URLs this page has loaded so far that the worker should have in its caches. */
export function currentPageWarmUrls(
  entries: readonly { name: string }[],
  location: { href: string; origin: string },
  dev: boolean,
): { pages: string[]; assets: string[] } {
  const page = new URL(location.href);
  page.hash = "";
  return {
    pages: [page.href],
    assets: warmableAssetUrls(
      entries.map((entry) => entry.name),
      { origin: location.origin, dev },
    ),
  };
}

/**
 * Ask the controlling worker to cache this page and the resources loaded so far. `includePage`
 * is false when the document itself already came through the worker (it was cached then).
 * Client-side navigations never fetch HTML (only a server-component payload, which the worker
 * does not cache), so components/offline/OfflineUi.tsx calls this on every route change.
 */
export function warmCurrentPage(options: { includePage: boolean }): void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  const controller = navigator.serviceWorker.controller;
  if (!controller) return;
  const entries: { name: string }[] =
    typeof performance !== "undefined" ? [...performance.getEntriesByType("resource")] : [];
  // The resource-timing buffer can fill up (250 entries by default) before the worker takes
  // control, so the document's own scripts, styles and preloads are listed as well.
  document
    .querySelectorAll<HTMLScriptElement | HTMLLinkElement>("script[src], link[href]")
    .forEach((element) => {
      const url = element instanceof HTMLScriptElement ? element.src : element.href;
      if (url) entries.push({ name: url });
    });
  const urls = currentPageWarmUrls(entries, window.location, process.env.NODE_ENV !== "production");
  controller.postMessage({
    type: "CACHE_URLS",
    pages: options.includePage ? urls.pages : [],
    assets: urls.assets,
  });
}

function watchForUpdate(
  registration: ServiceWorkerRegistration,
  container: ServiceWorkerContainer,
  handlers: RegisterHandlers,
): void {
  const announce = (worker: ServiceWorker) => {
    handlers.onUpdateReady?.(() => {
      let reloaded = false;
      container.addEventListener("controllerchange", () => {
        if (reloaded) return;
        reloaded = true;
        window.location.reload();
      });
      worker.postMessage({ type: "SKIP_WAITING" });
    });
  };
  const track = (worker: ServiceWorker | null) => {
    if (!worker) return;
    const check = () => {
      // "installed" with a controller present means an update is waiting, not a first install.
      if (worker.state === "installed" && container.controller) announce(worker);
    };
    check();
    worker.addEventListener("statechange", check);
  };
  if (registration.waiting && container.controller) announce(registration.waiting);
  track(registration.installing);
  registration.addEventListener("updatefound", () => track(registration.installing));
}

/** Development only: remove a worker that an earlier opt-in left behind. */
async function unregisterAll(container: ServiceWorkerContainer): Promise<void> {
  try {
    const registrations = await container.getRegistrations();
    if (registrations.length === 0) return;
    await Promise.all(registrations.map((r) => r.unregister()));
    if ("caches" in window) {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith("hoist-sw-")).map((n) => caches.delete(n)),
      );
    }
  } catch {
    // Nothing to clean up, or storage is unavailable.
  }
}

/**
 * Register the worker when the environment allows it. Resolves with the registration, or null
 * when nothing was registered. Never throws: a failed registration only means no offline support.
 */
export async function registerServiceWorker(
  handlers: RegisterHandlers = {},
  env: RegisterEnv = readRegisterEnv(),
): Promise<ServiceWorkerRegistration | null> {
  if (!env.supported) return null;
  const container = navigator.serviceWorker;
  if (!shouldRegister(env)) {
    if (!env.production) void unregisterAll(container);
    return null;
  }
  try {
    // A page that loaded through the worker already has its HTML cached.
    const documentCached = Boolean(container.controller);
    // Development pages register `/sw.js?mode=dev` (network-first chunks; see ./caching.ts).
    const registration = await container.register(swScriptUrl(!env.production), {
      scope: "/",
      updateViaCache: "none",
    });
    watchForUpdate(registration, container, handlers);
    await container.ready;
    await controlled(container);
    warmCurrentPage({ includePage: !documentCached });
    return registration;
  } catch (error) {
    console.warn("[offline] service worker registration failed:", error);
    return null;
  }
}
