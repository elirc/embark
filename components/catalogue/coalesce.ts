"use client";

/**
 * Filters that live in the URL (`/challenges?difficulty=easy`) without one `history.replaceState`
 * per keystroke: Safari throttles replaceState (about 100 calls in 30 seconds) and logs a warning,
 * and typing in the search box would get there quickly. The list reads a pending value at once,
 * so the UI never waits; the URL catches up after a short pause.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useUrlQuery } from "@/lib/challenges/url-query";

export interface Coalescer<T> {
  /** Remember `value`; apply only the latest one once things are quiet for `delay` ms. */
  push(value: T): void;
  /** Apply a pending value now (before navigating away). */
  flush(): void;
  /** Drop a pending value. */
  cancel(): void;
}

export function coalesce<T>(
  apply: (value: T) => void,
  delay: number,
  timers: {
    set: (fn: () => void, ms: number) => unknown;
    clear: (handle: unknown) => void;
  } = {
    set: (fn, ms) => setTimeout(fn, ms),
    clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  },
): Coalescer<T> {
  let handle: unknown = null;
  let pending: { value: T } | null = null;
  const run = () => {
    handle = null;
    if (!pending) return;
    const { value } = pending;
    pending = null;
    apply(value);
  };
  return {
    push(value) {
      pending = { value };
      if (handle !== null) timers.clear(handle);
      handle = timers.set(run, delay);
    },
    flush() {
      if (handle !== null) timers.clear(handle);
      run();
    },
    cancel() {
      if (handle !== null) timers.clear(handle);
      handle = null;
      pending = null;
    },
  };
}

/** `useUrlQuery`, with the `replaceState` behind it coalesced (see above). */
export function useCoalescedUrlQuery(
  delay = 300,
): [search: string, setSearch: (next: URLSearchParams) => void, flush: () => void] {
  const [urlSearch, setUrlSearch] = useUrlQuery();
  const [pending, setPending] = useState<string | null>(null);
  const writer = useMemo(
    () =>
      coalesce<URLSearchParams>((next) => {
        setUrlSearch(next);
        setPending(null);
      }, delay),
    [setUrlSearch, delay],
  );
  // Leaving the page (unmount) drops a pending write: the next page owns the URL by then.
  useEffect(() => () => writer.cancel(), [writer]);
  const set = useCallback(
    (next: URLSearchParams) => {
      const query = next.toString();
      setPending(query ? `?${query}` : "");
      writer.push(next);
    },
    [writer],
  );
  return [pending ?? urlSearch, set, writer.flush];
}
