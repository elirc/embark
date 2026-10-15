/**
 * Milestone 12 sync regression fix: "an account boot is coming on this page load".
 *
 * The header loads the sync engine (lib/progress/sync.ts) with `import()` so it is not in any
 * page's first load. Until that chunk has arrived, `bootAccount()` has not run and has not set
 * its read gate, so a workspace that mounts first would read (and show, and later autosave) the
 * device copy instead of the account's latest code. So:
 *
 * - the header (components/auth/AuthLinks.tsx) sets `window.__hoistAccountBoot = Date.now()`
 *   when its module is evaluated, before any component effect can read the store. It writes the
 *   global directly instead of importing this module, which keeps the landing bundle unchanged;
 * - `pendingAccountBoot()` (lib/progress/local.ts `ready()`) is the promise a signed-in
 *   device's reads wait on; guests never wait (local.ts checks for an owner first);
 * - `settleAccountBoot()` (sync.ts, when its own read gate is released) ends the wait.
 *
 * A fallback, counted from the header's mark, settles the wait if the sync engine never loads
 * (a failed chunk), so a page never hangs on it.
 */

declare global {
  interface Window {
    /** When the header's module was evaluated on this page load (see above). */
    __hoistAccountBoot?: number;
  }
}

/** Longest a signed-in page waits for the sync engine to load and finish its first pull. */
export const BOOT_SIGNAL_FALLBACK_MS = 10_000;

let settled = false;
let done: Promise<void> | null = null;
let resolveDone: () => void = () => {};
let fallback: ReturnType<typeof setTimeout> | undefined;

/** Mark a boot as coming (what the header does inline; tests call this). */
export function expectAccountBoot(at: number = Date.now()): void {
  if (typeof window !== "undefined") window.__hoistAccountBoot ??= at;
}

/** The boot pulled the account's data (or gave up): reads may go ahead. */
export function settleAccountBoot(): void {
  settled = true;
  resolveDone();
}

/** The promise to wait on while a boot is expected and not yet settled, else null. */
export function pendingAccountBoot(): Promise<void> | null {
  if (settled || typeof window === "undefined") return null;
  const since = window.__hoistAccountBoot;
  if (since === undefined) return null;
  const left = since + BOOT_SIGNAL_FALLBACK_MS - Date.now();
  if (left <= 0) {
    settled = true;
    return null;
  }
  done ??= new Promise<void>((resolve) => {
    resolveDone = () => {
      if (fallback !== undefined) clearTimeout(fallback);
      fallback = undefined;
      settled = true;
      resolve();
    };
    fallback = setTimeout(resolveDone, left);
  });
  return done;
}

/** Tests: forget the signal. */
export function resetAccountBootForTests(): void {
  if (fallback !== undefined) clearTimeout(fallback);
  fallback = undefined;
  settled = false;
  done = null;
  resolveDone = () => {};
  if (typeof window !== "undefined") delete window.__hoistAccountBoot;
}
