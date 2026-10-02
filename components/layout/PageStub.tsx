import type { ReactNode } from "react";

/**
 * Placeholder body for routes whose feature lands in a later milestone.
 * The milestone that builds the feature replaces the page that uses this.
 */
export function PageStub({
  title,
  milestone,
  children,
}: {
  title: string;
  milestone: number;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      {children}
      <p className="mt-4 text-muted">Coming in milestone {milestone}.</p>
    </div>
  );
}
