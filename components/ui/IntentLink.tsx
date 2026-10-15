"use client";

/**
 * A `next/link` that prefetches on intent instead of on sight (milestone 12, performance round 2).
 *
 * Next prefetches every link that enters the viewport as soon as the page has hydrated. The
 * header's eight links and a lesson's glossary terms are all in view on load, so every page
 * started with a dozen or more prefetch requests (and the target routes' scripts) competing with
 * its own editor and scripts for the network and the main thread, exactly while the page was
 * becoming interactive. This link prefetches when the visitor points at it, focuses it or
 * touches it, which is still well before the click lands; a visitor who never reaches for the
 * header pays nothing.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, FocusEvent, MouseEvent, TouchEvent } from "react";

type Props = Omit<ComponentProps<typeof Link>, "prefetch" | "href"> & { href: string };

export function IntentLink({ href, onMouseEnter, onFocus, onTouchStart, ...rest }: Props) {
  const router = useRouter();
  const prefetch = () => router.prefetch(href);
  return (
    <Link
      {...rest}
      href={href}
      prefetch={false}
      onMouseEnter={(event: MouseEvent<HTMLAnchorElement>) => {
        prefetch();
        onMouseEnter?.(event);
      }}
      onFocus={(event: FocusEvent<HTMLAnchorElement>) => {
        prefetch();
        onFocus?.(event);
      }}
      onTouchStart={(event: TouchEvent<HTMLAnchorElement>) => {
        prefetch();
        onTouchStart?.(event);
      }}
    />
  );
}
