"use client";

/**
 * The page's query string as a tiny external store, so list filters can live in the URL
 * (shareable, survive reloads) without copying them into React state. Updates use
 * `history.replaceState` and notify subscribers; back/forward (`popstate`) notifies too.
 * The server snapshot is empty: filters apply after hydration.
 */
import { useCallback, useSyncExternalStore } from "react";

const EVENT = "hoist:query-change";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export function useUrlQuery(): [string, (next: URLSearchParams) => void] {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  const setQuery = useCallback((next: URLSearchParams) => {
    const query = next.toString();
    try {
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
      );
    } catch {
      // Some embedded browsers refuse; nothing else to do.
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [search, setQuery];
}
