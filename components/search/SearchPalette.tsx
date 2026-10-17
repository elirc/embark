"use client";

/**
 * Global search body (SPEC 5.14): a combobox over the prebuilt MiniSearch index, results grouped
 * by type. Keyboard: Up/Down (and Home/End) move through the results, Enter opens one, Escape
 * closes the dialog. Focus stays in the input; the active result is announced through
 * `aria-activedescendant`. With an empty query it offers recent searches.
 */
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import { AccessBadge } from "@/components/catalogue/AccessBadge";
import { SkeletonBar } from "@/components/dashboard/Skeleton";
import {
  flattenGroups,
  loadSearchIndex,
  searchGrouped,
  type SearchGroup,
  type SearchIndex,
} from "@/lib/search/client";
import { addRecentSearch, clearRecentSearches, getRecentSearches } from "@/lib/search/recent";

type IndexState =
  | { status: "loading" }
  | { status: "ready"; index: SearchIndex }
  | { status: "error"; message: string };

interface Option {
  id: string;
  kind: "result" | "recent";
  /** Result href, or the recent query. */
  value: string;
}

const TYPE_ICON: Record<string, string> = {
  lesson: "M4 5h16M4 12h16M4 19h10",
  project: "M4 7l8-4 8 4-8 4-8-4zM4 7v10l8 4 8-4V7",
  challenge: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
  term: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11",
  cheatsheet: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  studio: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  practice: "M8 5l-6 7 6 7M16 5l6 7-6 7M14 3l-4 18",
  // An open book: a handbook chapter, exercise or template (routes to /handbook/<slug>).
  handbook: "M12 7a3 3 0 0 0-3-3H3v14h6a3 3 0 0 1 3 3zM12 7a3 3 0 0 1 3-3h6v14h-6a3 3 0 0 0-3 3z",
};

export function SearchPalette({ onNavigate }: { onNavigate(): void }) {
  const router = useRouter();
  const id = useId();
  const [state, setState] = useState<IndexState>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>(() => getRecentSearches());
  // SPEC 5.17: the root layout marks <body data-billing="on"> while billing is enabled.
  const [billing] = useState(
    () => typeof document !== "undefined" && document.body.dataset.billing === "on",
  );

  useEffect(() => {
    let cancelled = false;
    loadSearchIndex().then(
      (index) => {
        if (!cancelled) setState({ status: "ready", index });
      },
      (error: unknown) => {
        if (!cancelled) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : "Search is not available right now.",
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const groups: SearchGroup[] = useMemo(
    () => (state.status === "ready" ? searchGrouped(state.index, query) : []),
    [state, query],
  );
  const hits = flattenGroups(groups);
  const showRecent = query.trim() === "" && recent.length > 0;
  const options: Option[] = showRecent
    ? recent.map((q, i) => ({ id: `${id}-recent-${i}`, kind: "recent", value: q }))
    : hits.map((h, i) => ({ id: `${id}-hit-${i}`, kind: "result", value: h.href }));
  const activeIndex = options.length === 0 ? -1 : Math.min(active, options.length - 1);
  const activeId = activeIndex >= 0 ? options[activeIndex]!.id : undefined;

  // Keep the active option in view.
  useEffect(() => {
    if (!activeId) return;
    document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  const open = (option: Option | undefined) => {
    if (!option) return;
    if (option.kind === "recent") {
      setQuery(option.value);
      setActive(0);
      return;
    }
    setRecent(addRecentSearch(query));
    onNavigate();
    router.push(option.value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter and the arrows belong to an input method while it composes (Japanese, Chinese...).
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (options.length === 0) return;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((activeIndex + 1) % options.length);
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((activeIndex - 1 + options.length) % options.length);
        break;
      case "Home":
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          setActive(0);
        }
        break;
      case "End":
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          setActive(options.length - 1);
        }
        break;
      case "Enter":
        event.preventDefault();
        open(options[activeIndex]);
        break;
    }
  };

  const listId = `${id}-list`;
  const statusText =
    state.status === "loading"
      ? "Loading search…"
      : state.status === "error"
        ? state.message
        : query.trim() === ""
          ? recent.length > 0
            ? "Recent searches. Use the arrow keys to pick one."
            : "Type to search lessons, projects, challenges, the glossary, cheat sheets and the handbook."
          : hits.length === 0
            ? `No results for “${query.trim()}”.`
            : `${hits.length} result${hits.length === 1 ? "" : "s"}. Use the arrow keys, then Enter to open.`;

  // Index of each group's first hit in the flat option list.
  const groupStarts: number[] = [];
  for (let g = 0, start = 0; g < groups.length; g++) {
    groupStarts.push(start);
    start += groups[g]!.hits.length;
  }
  return (
    <div className="flex min-h-0 flex-col" data-testid="search-palette">
      <label htmlFor={`${id}-input`} className="sr-only">
        Search Hoist
      </label>
      <div className="flex items-center gap-2 rounded-control border border-control-border bg-background px-3 focus-within:border-focus">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
          className="shrink-0 text-muted"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search lessons, challenges, terms…"
          className="h-11 w-full bg-transparent text-foreground placeholder:text-muted focus:outline-none"
          data-testid="search-input"
        />
      </div>
      <p
        role="status"
        aria-live="polite"
        className="mt-2 text-sm text-muted"
        data-testid="search-status"
      >
        {statusText}
      </p>
      {state.status === "loading" && !showRecent ? (
        // Result-shaped rows while the index loads (audit shell-12), outside the listbox, which
        // may only hold options.
        <div aria-hidden className="mt-2" data-testid="search-skeleton">
          <SkeletonBar className="mx-2 mt-1 mb-2 h-3 w-16" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-start gap-3 px-2 py-2">
              <SkeletonBar className="mt-0.5 h-[18px] w-[18px] shrink-0" />
              <div className="min-w-0 flex-1">
                <SkeletonBar className={`h-4 ${i % 2 === 0 ? "w-48" : "w-36"} max-w-full`} />
                <SkeletonBar className="mt-1.5 h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : null}
      <div
        id={listId}
        role="listbox"
        aria-label={showRecent ? "Recent searches" : "Search results"}
        className="mt-2 max-h-[55dvh] min-h-0 overflow-y-auto"
        data-testid="search-results"
      >
        {showRecent ? (
          <div role="group" aria-labelledby={`${id}-recent-label`}>
            <div className="flex items-center justify-between px-2 py-1">
              <p id={`${id}-recent-label`} className="text-xs font-medium text-muted uppercase">
                Recent
              </p>
              <button
                type="button"
                tabIndex={-1}
                className="text-xs text-muted underline underline-offset-2 hover:text-foreground"
                // Keep focus in the search box: the button disappears once the list is cleared.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  clearRecentSearches();
                  setRecent([]);
                }}
              >
                Clear
              </button>
            </div>
            <ul role="presentation">
              {recent.map((q, i) => {
                const selected = i === activeIndex;
                return (
                  <li
                    key={q}
                    id={`${id}-recent-${i}`}
                    role="option"
                    aria-selected={selected}
                    className={`cursor-pointer rounded-control px-2 py-2 text-sm ${selected ? "bg-background ring-2 ring-focus" : ""}`}
                    onMouseMove={() => setActive(i)}
                    onClick={() => open(options[i])}
                  >
                    {q}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          groups.map((group, g) => (
            <div
              key={group.type}
              role="group"
              aria-labelledby={`${id}-g-${group.type}`}
              className="mb-2"
              data-group={group.type}
            >
              <p
                id={`${id}-g-${group.type}`}
                className="px-2 py-1 text-xs font-medium text-muted uppercase"
              >
                {group.label}
              </p>
              <ul role="presentation">
                {group.hits.map((hit, h) => {
                  const index = groupStarts[g]! + h;
                  const selected = index === activeIndex;
                  return (
                    <li
                      key={hit.id}
                      id={`${id}-hit-${index}`}
                      role="option"
                      aria-selected={selected}
                      data-href={hit.href}
                      className={`flex cursor-pointer items-start gap-3 rounded-control px-2 py-2 ${selected ? "bg-background ring-2 ring-focus" : ""}`}
                      onMouseMove={() => setActive(index)}
                      onClick={() => open(options[index])}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                        aria-hidden
                        className="mt-0.5 shrink-0 text-muted"
                      >
                        <path d={TYPE_ICON[hit.type]} />
                      </svg>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                          {hit.title}
                          {hit.access ? (
                            <AccessBadge access={hit.access} billing={billing} />
                          ) : null}
                        </span>
                        <span className="block truncate text-sm text-muted">
                          {hit.meta}
                          {hit.excerpt ? ` · ${hit.excerpt}` : ""}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>
      <p className="mt-3 hidden text-xs text-muted sm:block" aria-hidden>
        ↑ ↓ to move · Enter to open · Esc to close
      </p>
    </div>
  );
}
