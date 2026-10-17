/**
 * Loading skeletons (SPEC 8: "loading states use skeletons shaped like the content"), shared by
 * the dashboard, review, settings, certificates and the search palette. One look everywhere: a
 * bordered `bg-surface` card, like the card it stands in for, holding `bg-border` bars that pulse
 * (the pulse stops under reduced motion, app/globals.css). Skeletons are decoration: they are
 * hidden from assistive technology, and the page around them says what is loading (`aria-busy`,
 * a status line).
 */
import type { ReactNode } from "react";

/** One grey bar: a line of text, a heading, a button or a progress bar. */
export function SkeletonBar({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-control bg-border ${className}`} />;
}

/** A card outline with a heading bar, for content-shaped bars inside. */
export function SkeletonCard({
  children,
  className = "",
  heading = true,
}: {
  children?: ReactNode;
  className?: string;
  /** Draw the card's title bar (the dashboard cards all have one). */
  heading?: boolean;
}) {
  return (
    <div
      aria-hidden
      className={`rounded-card border border-border bg-surface p-4 sm:p-5 ${className}`}
    >
      {heading ? <SkeletonBar className="h-6 w-32" /> : null}
      <div className={heading ? "mt-3" : ""}>{children}</div>
    </div>
  );
}
