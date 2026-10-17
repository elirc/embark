import type { Metadata } from "next";
import Link from "next/link";
import { STANDALONE_TEXT_LINK } from "@/components/ui/text-link";
import { CATALOGUE_PAGE } from "@/components/catalogue/layout";
import { markdownSummary } from "@/components/catalogue/summary";
import { GlossaryIndex } from "@/components/reference/GlossaryIndex";
import { getCheatSheets, getGlossary, getTracks } from "@/lib/content/loader";

export const metadata: Metadata = {
  title: "Reference",
  description:
    "A searchable JavaScript glossary with runnable examples, and a cheat sheet for every track.",
};

export default function Page() {
  const tracks = new Map(getTracks().map((t) => [t.slug, t]));
  const sheets = [...getCheatSheets()].sort(
    (a, b) => (tracks.get(a.track)?.order ?? 99) - (tracks.get(b.track)?.order ?? 99),
  );
  const entries = getGlossary().map((t) => ({
    slug: t.slug,
    title: t.title,
    summary: markdownSummary(t.definition, 140),
  }));

  return (
    <div className={`${CATALOGUE_PAGE} space-y-10`}>
      <header className="max-w-prose space-y-2">
        <h1 className="text-3xl font-bold sm:text-4xl">Reference</h1>
        <p className="text-muted">
          Every term the lessons use, with an example you can run, and a printable cheat sheet for
          each track. Press <kbd className="font-mono">Ctrl</kbd> +{" "}
          <kbd className="font-mono">K</kbd> to search everything.
        </p>
        <p>
          <a href="#glossary-heading" className={`${STANDALONE_TEXT_LINK} text-sm`}>
            Jump to the glossary A–Z
          </a>
        </p>
      </header>

      <section aria-labelledby="sheets-heading" className="space-y-3">
        <h2 id="sheets-heading" className="text-2xl font-bold">
          Cheat sheets
        </h2>
        {sheets.length === 0 ? (
          <p className="text-muted">Cheat sheets arrive with each track.</p>
        ) : (
          // Two compact columns on phones, so the glossary is not three screens down.
          <ul
            className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3"
            data-testid="cheatsheet-list"
          >
            {sheets.map((s) => {
              const track = tracks.get(s.track);
              const sections = (s.body.match(/^## /gm) ?? []).length;
              return (
                <li
                  key={s.slug}
                  className="relative rounded-card border border-border bg-surface p-3 transition-colors duration-150 focus-within:border-control-border hover:border-control-border sm:p-4"
                >
                  <Link
                    href={`/reference/${s.slug}`}
                    className="text-sm font-medium after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus focus-visible:after:outline-solid sm:text-body"
                  >
                    {s.title}
                  </Link>
                  <p className="mt-1 text-xs text-muted sm:text-sm">
                    {track ? `Track ${track.order}` : s.track}
                    {sections > 0 ? ` · ${sections} sections` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="glossary-heading" className="space-y-3">
        <h2 id="glossary-heading" className="text-2xl font-bold">
          Glossary A–Z
        </h2>
        <GlossaryIndex entries={entries} />
      </section>
    </div>
  );
}
