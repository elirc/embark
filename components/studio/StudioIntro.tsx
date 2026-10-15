import Link from "next/link";
import { STUDIO_MODES } from "@/lib/studio/modes";
import { PRACTICE_FAMILIES, VARIANTS_PER_FAMILY } from "@/lib/practice/metadata";

/** Small server-rendered entrypoint shared by the landing page and skill map. */
export function StudioIntro() {
  return (
    <section
      aria-label="Explore more ways to learn"
      className="my-8 grid gap-5 rounded-card border border-accent/50 bg-surface p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-7"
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
      <div className="flex flex-wrap gap-3 sm:flex-col">
        <Link
          href="/studio"
          className="rounded-control bg-accent px-4 py-3 text-center font-medium text-on-accent"
        >
          Explore the Studio →
        </Link>
        <Link
          href="/practice"
          className="rounded-control border border-control-border px-4 py-3 text-center font-medium"
        >
          Open practice bank
        </Link>
      </div>
    </section>
  );
}
