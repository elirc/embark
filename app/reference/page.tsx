import type { Metadata } from "next";
import Link from "next/link";
import { GlossaryIndex } from "@/components/reference/GlossaryIndex";
import { plainText } from "@/lib/challenges/filters";
import { getCheatSheets, getGlossary, getTracks } from "@/lib/content/loader";

export const metadata: Metadata = {
  title: "Reference",
  description:
    "A searchable JavaScript glossary with runnable examples, and a cheat sheet for every track.",
};

const short = (text: string, max = 120) => {
  const plain = plainText(text);
  return plain.length > max ? `${plain.slice(0, max - 1).trimEnd()}…` : plain;
};

export default function Page() {
  const tracks = new Map(getTracks().map((t) => [t.slug, t]));
  const sheets = [...getCheatSheets()].sort(
    (a, b) => (tracks.get(a.track)?.order ?? 99) - (tracks.get(b.track)?.order ?? 99),
  );
  const entries = getGlossary().map((t) => ({
    slug: t.slug,
    title: t.title,
    summary: short(t.definition),
  }));

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:py-12">
      <header className="max-w-prose space-y-2">
        <h1 className="text-3xl font-bold sm:text-4xl">Reference</h1>
        <p className="text-muted">
          Every term the lessons use, with an example you can run, and a printable cheat sheet for
          each track. Press <kbd className="font-mono">Ctrl</kbd> +{" "}
          <kbd className="font-mono">K</kbd> to search everything.
        </p>
      </header>

      <section aria-labelledby="sheets-heading" className="space-y-3">
        <h2 id="sheets-heading" className="text-2xl font-bold">
          Cheat sheets
        </h2>
        {sheets.length === 0 ? (
          <p className="text-muted">Cheat sheets arrive with each track.</p>
        ) : (
          <ul
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="cheatsheet-list"
          >
            {sheets.map((s) => (
              <li key={s.slug} className="rounded-card border border-border bg-surface p-4">
                <Link
                  href={`/reference/${s.slug}`}
                  className="font-medium underline underline-offset-2"
                >
                  {s.title}
                </Link>
                <p className="mt-1 text-sm text-muted">{tracks.get(s.track)?.title ?? s.track}</p>
              </li>
            ))}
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
