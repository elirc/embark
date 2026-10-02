"use client";

/**
 * Glossary A–Z (SPEC 5.14): terms grouped by first letter, a letter index, and a filter box
 * that narrows the list as you type (title first, then definition words).
 */
import Link from "next/link";
import { useId, useState } from "react";

export interface GlossaryEntry {
  slug: string;
  title: string;
  /** Plain-text definition, cut short. */
  summary: string;
}

/** The letter a term is filed under: A–Z, or "#" for anything else (`console.log` -> C). */
export function letterOf(title: string): string {
  const first = title
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9]/g, "")
    .charAt(0)
    .toUpperCase();
  return /[A-Z]/.test(first) ? first : "#";
}

export function groupByLetter(entries: readonly GlossaryEntry[]): [string, GlossaryEntry[]][] {
  const groups = new Map<string, GlossaryEntry[]>();
  for (const e of [...entries].sort((a, b) =>
    a.title.localeCompare(b.title, "en", { sensitivity: "base" }),
  )) {
    const letter = letterOf(e.title);
    groups.set(letter, [...(groups.get(letter) ?? []), e]);
  }
  return [...groups.entries()].sort(([a], [b]) =>
    a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b),
  );
}

export function filterEntries(entries: readonly GlossaryEntry[], query: string): GlossaryEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...entries];
  return entries.filter((e) => {
    const text = `${e.title} ${e.slug.replace(/-/g, " ")} ${e.summary}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

export function GlossaryIndex({ entries }: { entries: GlossaryEntry[] }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const visible = filterEntries(entries, query);
  const groups = groupByLetter(visible);

  return (
    <div className="space-y-4">
      <div className="max-w-md space-y-1">
        <label htmlFor={`${id}-filter`} className="block font-medium">
          Filter terms
        </label>
        <input
          id={`${id}-filter`}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="for example: string, const, error"
          className="h-10 w-full rounded-control border border-control-border bg-surface px-3 text-foreground placeholder:text-muted"
          data-testid="glossary-filter"
        />
      </div>
      <p
        role="status"
        aria-live="polite"
        className="text-sm text-muted"
        data-testid="glossary-count"
      >
        {query.trim()
          ? `${visible.length} of ${entries.length} terms match`
          : `${entries.length} terms`}
      </p>
      {groups.length > 0 ? (
        <nav aria-label="Glossary letters">
          <ul className="flex flex-wrap gap-1">
            {groups.map(([letter]) => (
              <li key={letter}>
                <a
                  href={`#letter-${letter === "#" ? "other" : letter.toLowerCase()}`}
                  className="flex h-9 min-w-9 items-center justify-center rounded-control border border-border px-2 text-sm font-medium hover:border-accent"
                >
                  {letter}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : (
        <p className="rounded-card border border-border bg-surface p-4 text-muted">
          No term matches “{query.trim()}”. Try a shorter word, or search everything with Ctrl + K.
        </p>
      )}
      <div className="space-y-6" data-testid="glossary-groups">
        {groups.map(([letter, terms]) => (
          <section
            key={letter}
            id={`letter-${letter === "#" ? "other" : letter.toLowerCase()}`}
            aria-labelledby={`${id}-${letter}`}
            className="scroll-mt-20"
          >
            <h3
              id={`${id}-${letter}`}
              className="border-b border-border pb-1 font-heading text-xl font-bold"
            >
              {letter}
            </h3>
            <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
              {terms.map((t) => (
                <li key={t.slug} data-term-slug={t.slug}>
                  <Link
                    href={`/reference/${t.slug}`}
                    className="font-medium underline underline-offset-2"
                  >
                    {t.title}
                  </Link>
                  <p className="text-sm text-muted">{t.summary}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
