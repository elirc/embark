"use client";

/**
 * The /handbook/search results (client island; the page around it is server-rendered). The query
 * and the filters live in the URL (`?q=&section=&kind=`, kept current with `history.replaceState`
 * so typing does not add history entries), so a search can be shared or reloaded.
 *
 * Results are pages, best first, each with its matched sections as links to their headings.
 * Section and kind filters show only what the query matched, with counts. Keyboard: "/" focuses
 * the field, Down moves from the field to the first result link, Up and Down (Home and End) move
 * between result links, and Up from the first link returns to the field.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  loadHandbookIndex,
  searchHandbookIndex,
  type HandbookResult,
  type HandbookSearchIndex,
} from "@/lib/handbook/search";
import { useSlashToFocus } from "@/lib/handbook/search-keys";
import type { HandbookIndexSection } from "@/lib/handbook/search-options";
import type { HandbookKind } from "@/lib/handbook/types";
import { SearchHighlight, SearchIcon } from "./SearchHighlight";

type IndexState =
  | { status: "loading" }
  | { status: "ready"; index: HandbookSearchIndex }
  | { status: "error"; message: string };

const KINDS: { kind: HandbookKind; one: string; many: string }[] = [
  { kind: "chapter", one: "Chapter", many: "Chapters" },
  { kind: "exercise", one: "Exercise", many: "Exercises" },
  { kind: "template", one: "Template", many: "Templates" },
  { kind: "section", one: "Section introduction", many: "Section introductions" },
  { kind: "page", one: "Page", many: "Pages" },
];
const KIND_ONE = new Map(KINDS.map((k) => [k.kind, k.one]));
const isKind = (value: string | null): value is HandbookKind =>
  value !== null && KINDS.some((k) => k.kind === value);

/** Pages listed at once; the status line says when there are more. */
const SHOWN = 50;

const CHIP =
  "inline-flex min-h-9 items-center gap-1.5 rounded-pill border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const chipClass = (pressed: boolean) =>
  `${CHIP} ${pressed ? "border-accent bg-accent/15 font-medium text-foreground" : "border-control-border bg-surface text-muted hover:text-foreground"}`;

function searchUrl(query: string, section: string | null, kind: HandbookKind | null): string {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (section) params.set("section", section);
  if (kind) params.set("kind", kind);
  const qs = params.toString();
  return `/handbook/search${qs ? `?${qs}` : ""}`;
}

/**
 * `sections` (from the server's handbook tree) label the filters until the index loads; then the
 * index's own list is used, so the filters always match the pages the index holds.
 */
export function SearchResults({ sections: initialSections }: { sections: HandbookIndexSection[] }) {
  const params = useSearchParams();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const urlQuery = params.get("q") ?? "";
  const urlSection = params.get("section");
  const urlKindRaw = params.get("kind");
  const urlKind = isKind(urlKindRaw) ? urlKindRaw : null;

  const [query, setQuery] = useState(urlQuery);
  const [section, setSection] = useState<string | null>(urlSection);
  const [kind, setKind] = useState<HandbookKind | null>(urlKind);
  const [state, setState] = useState<IndexState>({ status: "loading" });
  const deferred = useDeferredValue(query);

  // Back and forward (or a link to another search) change the URL from outside: follow it.
  const urlKey = searchUrl(urlQuery, urlSection, urlKind);
  const [seenUrl, setSeenUrl] = useState(urlKey);
  if (urlKey !== seenUrl) {
    setSeenUrl(urlKey);
    if (urlKey !== searchUrl(query, section, kind)) {
      setQuery(urlQuery);
      setSection(urlSection);
      setKind(urlKind);
    }
  }

  const update = (next: {
    query?: string;
    section?: string | null;
    kind?: HandbookKind | null;
  }) => {
    const q = next.query ?? query;
    const s = next.section !== undefined ? next.section : section;
    const k = next.kind !== undefined ? next.kind : kind;
    if (next.query !== undefined) setQuery(q);
    if (next.section !== undefined) setSection(s);
    if (next.kind !== undefined) setKind(k);
    window.history.replaceState(null, "", searchUrl(q, s, k));
  };

  useEffect(() => {
    let cancelled = false;
    loadHandbookIndex().then(
      (index) => {
        if (!cancelled) setState({ status: "ready", index });
      },
      (error: unknown) => {
        if (!cancelled) {
          setState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Handbook search is not available right now.",
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  useSlashToFocus(inputRef);

  // Every match for the query; the filters are applied below so each can show counts.
  const all: HandbookResult[] = useMemo(
    () =>
      state.status === "ready"
        ? searchHandbookIndex(state.index, deferred, { limit: 1000, headingsPerPage: 5 })
        : [],
    [state, deferred],
  );
  const sectionCounts = new Map<string, number>();
  const kindCounts = new Map<HandbookKind, number>();
  for (const r of all) {
    if (!kind || r.page.kind === kind) {
      sectionCounts.set(r.page.section, (sectionCounts.get(r.page.section) ?? 0) + 1);
    }
    if (!section || r.page.section === section) {
      kindCounts.set(r.page.kind, (kindCounts.get(r.page.kind) ?? 0) + 1);
    }
  }
  const matching = all.filter(
    (r) => (!section || r.page.section === section) && (!kind || r.page.kind === kind),
  );
  const shown = matching.slice(0, SHOWN);
  const trimmed = deferred.trim();
  const sections = state.status === "ready" ? state.index.sections : initialSections;
  const sectionTitle = (sid: string) => sections.find((s) => s.id === sid)?.title ?? sid;
  const filterNote = [
    section ? `in ${sectionTitle(section)}` : null,
    kind ? `(${KINDS.find((k) => k.kind === kind)!.many.toLowerCase()} only)` : null,
  ]
    .filter(Boolean)
    .join(" ");

  const status = !trimmed
    ? "Type a word or two to search every chapter, exercise and template of the handbook."
    : state.status === "loading"
      ? "Loading the handbook index…"
      : state.status === "error"
        ? state.message
        : matching.length === 0
          ? `No pages match “${trimmed}”${filterNote ? ` ${filterNote}` : ""}.`
          : `${matching.length} ${matching.length === 1 ? "page matches" : "pages match"} “${trimmed}”${filterNote ? ` ${filterNote}` : ""}${matching.length > SHOWN ? `; the first ${SHOWN} are shown` : ""}.`;

  const links = () =>
    Array.from(listRef.current?.querySelectorAll<HTMLAnchorElement>("a[data-result-link]") ?? []);

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "ArrowDown") {
      const first = links()[0];
      if (first) {
        event.preventDefault();
        first.focus();
      }
    } else if (event.key === "Escape" && query) {
      event.preventDefault();
      update({ query: "" });
    }
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLOListElement>) => {
    const all = links();
    const at = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (at === -1) return;
    let next: HTMLElement | undefined;
    if (event.key === "ArrowDown") next = all[Math.min(at + 1, all.length - 1)];
    else if (event.key === "ArrowUp")
      next = at === 0 ? (inputRef.current ?? undefined) : all[at - 1];
    else if (event.key === "Home") next = all[0];
    else if (event.key === "End") next = all[all.length - 1];
    else return;
    event.preventDefault();
    next?.focus();
  };

  const presentKinds = KINDS.filter((k) => (kindCounts.get(k.kind) ?? 0) > 0 || k.kind === kind);
  const presentSections = sections.filter(
    (s) => (sectionCounts.get(s.id) ?? 0) > 0 || s.id === section,
  );
  const ready = state.status === "ready" && trimmed !== "";

  return (
    <div
      className="space-y-5"
      data-testid="handbook-search"
      data-ready={state.status === "ready" ? "true" : "false"}
    >
      <form
        role="search"
        aria-label="Handbook search"
        action="/handbook/search"
        method="get"
        onSubmit={(event) => {
          event.preventDefault();
          links()[0]?.focus();
        }}
      >
        <label htmlFor={`${id}-q`} className="mb-1.5 block text-sm font-medium">
          Search the handbook
        </label>
        <div className="flex items-center gap-2 rounded-control border border-control-border bg-surface px-3 focus-within:border-focus focus-within:ring-2 focus-within:ring-focus">
          <SearchIcon />
          <input
            ref={inputRef}
            id={`${id}-q`}
            name="q"
            type="search"
            value={query}
            onChange={(event) => update({ query: event.target.value })}
            onKeyDown={onInputKeyDown}
            aria-keyshortcuts="/"
            aria-describedby={`${id}-status`}
            aria-controls={`${id}-results`}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            placeholder="Caching, retries, code review…"
            className="h-12 w-full min-w-0 bg-transparent text-foreground placeholder:text-muted focus:outline-none"
            data-testid="handbook-search-query"
          />
          <kbd
            aria-hidden
            className="hidden rounded border border-border px-1.5 text-xs text-muted sm:inline"
          >
            /
          </kbd>
        </div>
      </form>

      <p
        id={`${id}-status`}
        role="status"
        aria-live="polite"
        className="text-sm text-muted"
        data-testid="handbook-search-echo"
      >
        {status}
      </p>

      {ready && (all.length > 0 || section || kind) ? (
        <div className="space-y-3" data-testid="handbook-search-filters">
          <div role="group" aria-labelledby={`${id}-sections`} className="flex flex-wrap gap-2">
            <span id={`${id}-sections`} className="sr-only">
              Filter by section
            </span>
            <button
              type="button"
              aria-pressed={section === null}
              className={chipClass(section === null)}
              onClick={() => update({ section: null })}
            >
              All sections
            </button>
            {presentSections.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={section === s.id}
                className={chipClass(section === s.id)}
                onClick={() => update({ section: section === s.id ? null : s.id })}
                data-section={s.id}
              >
                {s.title}
                <span className="text-xs text-muted">{sectionCounts.get(s.id) ?? 0}</span>
              </button>
            ))}
          </div>
          {presentKinds.length > 1 || kind ? (
            <div role="group" aria-labelledby={`${id}-kinds`} className="flex flex-wrap gap-2">
              <span id={`${id}-kinds`} className="sr-only">
                Filter by kind of page
              </span>
              <button
                type="button"
                aria-pressed={kind === null}
                className={chipClass(kind === null)}
                onClick={() => update({ kind: null })}
              >
                All kinds
              </button>
              {presentKinds.map((k) => (
                <button
                  key={k.kind}
                  type="button"
                  aria-pressed={kind === k.kind}
                  className={chipClass(kind === k.kind)}
                  onClick={() => update({ kind: kind === k.kind ? null : k.kind })}
                  data-kind={k.kind}
                >
                  {k.many}
                  <span className="text-xs text-muted">{kindCounts.get(k.kind) ?? 0}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {state.status === "loading" && trimmed ? (
        <div aria-hidden className="space-y-3" data-testid="handbook-search-skeleton">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-card border border-border bg-surface p-4">
              <div className="h-5 w-2/3 animate-pulse rounded-control bg-border" />
              <div className="mt-2 h-3 w-1/3 animate-pulse rounded-control bg-border" />
              <div className="mt-3 h-3 w-full animate-pulse rounded-control bg-border" />
            </div>
          ))}
        </div>
      ) : null}

      {state.status === "error" && trimmed ? (
        <p className="rounded-card border border-border bg-surface p-4 text-sm">
          You can still{" "}
          <Link href="/handbook" prefetch={false} className="text-accent-text underline">
            browse the handbook by section
          </Link>
          .
        </p>
      ) : null}

      {ready && matching.length === 0 ? (
        <div
          className="space-y-3 rounded-card border border-border bg-surface p-5"
          data-testid="handbook-search-empty"
        >
          <p className="font-medium">Nothing in the handbook matches that yet.</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            {section || kind ? (
              <li>
                <button
                  type="button"
                  className="text-accent-text underline underline-offset-2"
                  onClick={() => update({ section: null, kind: null })}
                >
                  Search every section and kind
                </button>{" "}
                instead of only the filtered ones.
              </li>
            ) : null}
            <li>Try fewer or shorter words: “cache” finds caching and cached.</li>
            <li>
              Check the spelling of words shorter than five letters (longer ones forgive a typo).
            </li>
            <li>
              Or{" "}
              <Link href="/handbook" prefetch={false} className="text-accent-text underline">
                browse the sections
              </Link>
              .
            </li>
          </ul>
        </div>
      ) : null}

      <ol
        ref={listRef}
        id={`${id}-results`}
        aria-label="Handbook search results"
        className="space-y-3"
        onKeyDown={onListKeyDown}
        data-testid="handbook-search-results"
      >
        {ready
          ? shown.map((result) => (
              <li
                key={result.page.slug}
                className="rounded-card border border-border bg-surface p-4"
                data-testid="handbook-search-result"
                data-slug={result.page.slug}
              >
                <h2 className="text-lg leading-snug font-semibold">
                  <Link
                    href={result.page.href}
                    prefetch={false}
                    data-result-link
                    className="rounded-control underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <SearchHighlight text={result.page.title} terms={result.terms} />
                  </Link>
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {result.sectionTitle} · {KIND_ONE.get(result.page.kind)}
                </p>
                {result.pageMatch || result.headings.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">
                    <SearchHighlight text={result.page.summary} terms={result.terms} />
                  </p>
                ) : null}
                {result.headings.length > 0 ? (
                  <ul
                    className="mt-3 space-y-2 border-l border-border pl-3"
                    aria-label={`Matching sections of ${result.page.title}`}
                  >
                    {result.headings.map((h) => (
                      <li key={h.href}>
                        <Link
                          href={h.href}
                          prefetch={false}
                          data-result-link
                          className="inline-flex min-h-6 items-center rounded-control text-sm font-medium text-accent-text underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                        >
                          <SearchHighlight text={h.heading} terms={result.terms} />
                        </Link>
                        {h.excerpt ? (
                          <p className="text-sm text-muted">
                            <SearchHighlight text={h.excerpt} terms={result.terms} />
                          </p>
                        ) : null}
                      </li>
                    ))}
                    {result.headingCount > result.headings.length ? (
                      <li className="text-xs text-muted">
                        and {result.headingCount - result.headings.length} more{" "}
                        {result.headingCount - result.headings.length === 1
                          ? "section"
                          : "sections"}
                      </li>
                    ) : null}
                  </ul>
                ) : null}
              </li>
            ))
          : null}
      </ol>
    </div>
  );
}
