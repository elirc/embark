import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { STUDIO_MODES } from "@/lib/studio/modes";
import { PRACTICE_FAMILIES, VARIANTS_PER_FAMILY } from "@/lib/practice/metadata";

/**
 * Small server-rendered entrypoint shared by the landing page, dashboard and skill map. It is a
 * promotion, not the page's main action, so its links are secondary buttons: each host page keeps
 * its own single primary action (SPEC 8). Below `sm` the two buttons fill the column so their
 * edges line up with the cards around them.
 */
export function StudioIntro({ className = "my-8" }: { className?: string }) {
  return (
    <section
      aria-label="Explore more ways to learn"
      className={`${className} grid gap-5 rounded-card border border-accent/50 bg-surface p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-7`}
    >
      <div>
        <p className="text-xs font-bold tracking-widest text-accent-text uppercase">
          New · Learning Studio
        </p>
        <h2 className="mt-2 text-xl font-bold">Find the way that makes it click.</h2>
        <p className="mt-2 max-w-xl text-muted">
          {STUDIO_MODES.length} teaching modes, guided paths, spaced review, personal collections,
          and {(PRACTICE_FAMILIES.length * VARIANTS_PER_FAMILY).toLocaleString("en-US")} coding
          variations.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <Link href="/studio" className={buttonClasses("secondary", "md", "w-full")}>
          Explore the Studio →
        </Link>
        <Link href="/practice" className={buttonClasses("secondary", "md", "w-full")}>
          Open practice bank
        </Link>
      </div>
    </section>
  );
}
