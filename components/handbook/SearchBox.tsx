"use client";

/**
 * The handbook's search field (sidebar): a combobox over the handbook's own index
 * (lib/handbook/search.ts). Typing lists the best pages inline, each with up to two matched
 * sections; Up/Down move through them, Enter opens one, and Enter with nothing picked (or the
 * last row) opens every result at /handbook/search?q=. Escape closes the list, then clears the
 * field. "/" focuses the field on any page that shows it (lib/handbook/search-keys.ts); where the
 * sidebar is collapsed (small screens), "/" opens the results page instead.
 *
 * Without JavaScript it is a plain GET form to /handbook/search. The index is fetched when the
 * field takes focus or the pointer reaches it, and only once per page.
 */
import { useRouter } from "next/navigation";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import {
  loadHandbookIndex,
  searchHandbookIndex,
  type HandbookSearchIndex,
} from "@/lib/handbook/search";
import { useSlashToFocus } from "@/lib/handbook/search-keys";
import { SearchHighlight, SearchIcon } from "./SearchHighlight";

type IndexState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; index: HandbookSearchIndex }
  | { status: "error"; message: string };

interface Row {
  id: string;
  href: string;
  kind: "page" | "heading" | "all";
}

const PAGES = 5;
const HEADINGS = 2;

export const resultsHref = (query: string) =>
  `/handbook/search${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`;

export function SearchBox({ className = "" }: { className?: string }) {
  const router = useRouter();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<IndexState>({ status: "idle" });
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const deferred = useDeferredValue(query);

  // Start loading the index once; a failed load may be retried on the next focus or keystroke.
  const started = useRef(false);
  const load = useCallback(() => {
    if (started.current) return;
    started.current = true;
    setState({ status: "loading" });
    loadHandbookIndex().then(
      (index) => setState({ status: "ready", index }),
      (error: unknown) => {
        started.current = false;
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "Handbook search is not available.",
        });
      },
    );
  }, []);

  const toResults = useCallback(() => router.push(resultsHref("")), [router]);
  useSlashToFocus(inputRef, toResults);

  const results = useMemo(
    () =>
      state.status === "ready"
        ? searchHandbookIndex(state.index, deferred, { limit: PAGES, headingsPerPage: HEADINGS })
        : [],
    [state, deferred],
  );

  const trimmed = query.trim();
  const rows: Row[] = [];
  for (const [r, result] of results.entries()) {
    rows.push({ id: `${id}-p${r}`, href: result.page.href, kind: "page" });
    result.headings.forEach((h, i) =>
      rows.push({ id: `${id}-p${r}-h${i}`, href: h.href, kind: "heading" }),
    );
  }
  if (trimmed && state.status === "ready" && results.length > 0) {
    rows.push({ id: `${id}-all`, href: resultsHref(trimmed), kind: "all" });
  }
  const showList = open && trimmed !== "";
  const activeIndex = showList && active < rows.length ? active : -1;
  const activeId = activeIndex >= 0 ? rows[activeIndex]!.id : undefined;
  const rowIndex = new Map(rows.map((row, i) => [row.id, i]));

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  const go = (href: string) => {
    setOpen(false);
    setActive(-1);
    inputRef.current?.blur();
    router.push(href);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    switch (event.key) {
      case "ArrowDown":
        if (!trimmed) return;
        event.preventDefault();
        setOpen(true);
        if (rows.length > 0) setActive((activeIndex + 1) % rows.length);
        break;
      case "ArrowUp":
        if (!trimmed || rows.length === 0) return;
        event.preventDefault();
        setOpen(true);
        setActive(activeIndex <= 0 ? rows.length - 1 : activeIndex - 1);
        break;
      case "Escape":
        if (showList) {
          event.preventDefault();
          setOpen(false);
          setActive(-1);
        } else if (query) {
          event.preventDefault();
          setQuery("");
        }
        break;
      case "Enter":
        event.preventDefault();
        if (activeIndex >= 0) go(rows[activeIndex]!.href);
        else if (trimmed) go(resultsHref(trimmed));
        break;
    }
  };

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
      setActive(-1);
    }
  };

  const listId = `${id}-list`;
  const status =
    !trimmed || state.status === "idle"
      ? ""
      : state.status === "loading"
        ? "Loading the handbook index…"
        : state.status === "error"
          ? state.message
          : results.length === 0
            ? `No handbook pages match “${trimmed}”.`
            : `${results.length === PAGES ? "Top" : results.length} ${results.length === 1 ? "page" : "pages"}. Use the arrow keys, then Enter to open.`;

  return (
    <div className={`relative ${className}`} onBlur={onBlur} data-testid="handbook-search-box">
      <form
        role="search"
        aria-label="Handbook search"
        action="/handbook/search"
        method="get"
        onSubmit={(event) => {
          event.preventDefault();
          if (activeIndex >= 0) go(rows[activeIndex]!.href);
          else go(resultsHref(trimmed));
        }}
      >
        <label htmlFor={`${id}-input`} className="sr-only">
          Search the handbook
        </label>
        <div className="flex items-center gap-2 rounded-control border border-control-border bg-surface px-2.5 focus-within:border-focus focus-within:ring-2 focus-within:ring-focus">
          <SearchIcon />
          <input
            ref={inputRef}
            id={`${id}-input`}
            name="q"
            type="search"
            role="combobox"
            aria-expanded={showList && rows.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeId}
            aria-keyshortcuts="/"
            aria-describedby={`${id}-status`}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            value={query}
            placeholder="Search the handbook"
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
              setActive(-1);
              load();
            }}
            onFocus={() => {
              load();
              if (trimmed) setOpen(true);
            }}
            onPointerEnter={load}
            onKeyDown={onKeyDown}
            className="h-10 w-full min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            data-testid="handbook-search-input"
          />
          <kbd
            aria-hidden
            className="hidden rounded border border-border px-1.5 text-xs text-muted lg:inline"
          >
            /
          </kbd>
        </div>
      </form>
      <p
        id={`${id}-status`}
        role="status"
        aria-live="polite"
        className={showList && status ? "mt-1.5 px-1 text-xs text-muted" : "sr-only"}
        data-testid="handbook-search-status"
      >
        {showList ? status : ""}
      </p>
      <div
        id={listId}
        role="listbox"
        aria-label="Handbook results"
        hidden={!showList || rows.length === 0}
        className="mt-1.5 max-h-[60dvh] overflow-y-auto rounded-card border border-border bg-surface p-1 shadow-md"
        data-testid="handbook-search-list"
      >
        {results.map((result, r) => {
          const pageRow = rowIndex.get(`${id}-p${r}`)!;
          return (
            <div key={result.page.slug} role="group" aria-label={result.page.title}>
              <div
                id={`${id}-p${r}`}
                role="option"
                aria-selected={pageRow === activeIndex}
                data-href={result.page.href}
                className={`cursor-pointer rounded-control px-2 py-1.5 ${pageRow === activeIndex ? "bg-background ring-2 ring-focus" : "hover:bg-background"}`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => setActive(pageRow)}
                onClick={() => go(result.page.href)}
              >
                <span className="block text-sm leading-snug font-medium text-foreground">
                  <SearchHighlight text={result.page.title} terms={result.terms} />
                </span>
                <span className="block text-xs text-muted">{result.sectionTitle}</span>
              </div>
              {result.headings.map((heading, i) => {
                const rowId = `${id}-p${r}-h${i}`;
                const index = rowIndex.get(rowId)!;
                return (
                  <div
                    key={heading.href}
                    id={rowId}
                    role="option"
                    aria-selected={index === activeIndex}
                    data-href={heading.href}
                    className={`ml-3 cursor-pointer rounded-control border-l border-border py-1 pr-2 pl-2.5 text-sm leading-snug text-muted ${index === activeIndex ? "bg-background text-foreground ring-2 ring-focus" : "hover:bg-background hover:text-foreground"}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActive(index)}
                    onClick={() => go(heading.href)}
                  >
                    <SearchHighlight text={heading.heading} terms={result.terms} />
                  </div>
                );
              })}
            </div>
          );
        })}
        {rows.at(-1)?.kind === "all" ? (
          <div
            id={`${id}-all`}
            role="option"
            aria-selected={activeIndex === rows.length - 1}
            data-href={resultsHref(trimmed)}
            className={`mt-1 cursor-pointer rounded-control border-t border-border px-2 py-2 text-sm font-medium text-accent-text ${activeIndex === rows.length - 1 ? "bg-background ring-2 ring-focus" : "hover:bg-background"}`}
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => setActive(rows.length - 1)}
            onClick={() => go(resultsHref(trimmed))}
            data-testid="handbook-search-all"
          >
            See all results for “{trimmed}”
          </div>
        ) : null}
      </div>
    </div>
  );
}
