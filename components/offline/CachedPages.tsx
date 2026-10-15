"use client";

/**
 * On the offline page: the lessons, projects, challenges and reference pages this device has
 * cached, read from the service worker's page caches. Renders nothing until the list is known.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { CACHE_PREFIX } from "@/lib/offline/caching";

const LISTED = /^\/(lessons|projects|challenges|reference|tracks|playground|learn)(\/|$)/;

/** Pathnames worth listing, deduplicated and sorted; the offline page itself is left out. */
export function listablePaths(urls: readonly string[], origin: string): string[] {
  const paths = new Set<string>();
  for (const raw of urls) {
    try {
      const url = new URL(raw, origin);
      if (url.origin === origin && LISTED.test(url.pathname)) paths.add(url.pathname);
    } catch {
      // Not a URL; skip it.
    }
  }
  return [...paths].sort();
}

function label(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  const kind = parts[0]!;
  const rest = parts.slice(1).map((p) => p.replace(/-/g, " "));
  if (rest.length === 0) return kind[0]!.toUpperCase() + kind.slice(1);
  return `${kind[0]!.toUpperCase()}${kind.slice(1, -1)}: ${rest.join(" / ")}`;
}

export function CachedPages() {
  const [paths, setPaths] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!("caches" in window)) return [];
      const names = (await caches.keys()).filter(
        (n) => n.startsWith(CACHE_PREFIX) && n.endsWith("-pages"),
      );
      const urls: string[] = [];
      for (const name of names) {
        const keys = await (await caches.open(name)).keys();
        urls.push(...keys.map((request) => request.url));
      }
      return listablePaths(urls, window.location.origin);
    })()
      .then((list) => {
        if (!cancelled) setPaths(list);
      })
      .catch(() => {
        if (!cancelled) setPaths([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!paths || paths.length === 0) return null;
  return (
    <section className="mt-10" aria-labelledby="offline-available">
      <h2 id="offline-available" className="text-lg font-semibold">
        Available offline on this device
      </h2>
      <ul className="mt-3 flex flex-col gap-1" data-testid="offline-cached-pages">
        {paths.map((pathname) => (
          <li key={pathname}>
            <Link href={pathname} className="text-accent-text underline-offset-2 hover:underline">
              {label(pathname)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
