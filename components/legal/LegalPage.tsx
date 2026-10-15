import type { ReactNode } from "react";

/**
 * Shared frame for `/privacy` and `/terms` (SPEC 5.19): a visible notice that the text still
 * needs legal review, then short sections.
 */
export function LegalPage({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <p
        role="note"
        className="rounded-card border-2 border-accent bg-surface p-4 font-semibold"
        data-testid="legal-review-notice"
      >
        This page needs legal review before public launch.
      </p>
      <h1 className="mt-8 text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
      <div className="mt-4 max-w-prose text-lg">{intro}</div>
      <div className="mt-8 space-y-8">{children}</div>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  const id = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return (
    <section aria-labelledby={id} className="max-w-prose">
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      <div className="mt-2 space-y-3 [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </section>
  );
}
