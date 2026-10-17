import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

/**
 * A small entry point to the engineering handbook on /learn, after the skill map. Secondary
 * styling: the page's own primary action stays the skill map (SPEC 8).
 */
export function HandbookLearnCard({ className = "mt-8" }: { className?: string }) {
  return (
    <section
      aria-labelledby="learn-handbook-heading"
      className={`${className} grid gap-4 rounded-card border border-border bg-surface p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6`}
      data-testid="learn-handbook"
    >
      <div>
        <h2 id="learn-handbook-heading" className="text-xl font-bold">
          After the tracks: the engineering handbook
        </h2>
        <p className="mt-2 text-muted">
          Chapters on design, quality, systems and people, with graded exercises and templates for
          working as a professional engineer.
        </p>
      </div>
      <Link href="/handbook" prefetch={false} className={buttonClasses("secondary", "md")}>
        Open the handbook
      </Link>
    </section>
  );
}
