"use client";

/**
 * Static syntax highlighting for client components (hints, predict and blanks code views,
 * order-puzzle lines, challenge solutions, placement quiz, review cards). Milestone 12
 * (performance): the highlighter (lib/mdx/highlight.tsx) needs the Lezer parsers from
 * `@codemirror/lang-*`, which pull in CodeMirror's language core: about 170 KiB gzipped that
 * used to sit in the first load of every page with a hint panel. Here it is loaded with
 * `import()` once a component that shows code mounts, and the code is shown as plain text until
 * it arrives (the same text, so nothing moves; only the colours appear).
 *
 * `useSyncExternalStore` with a `null` server snapshot keeps hydration exact: the server and the
 * hydrating client both render plain text, then the client re-renders with colours. After the
 * module has loaded once, components that mount later render highlighted at once.
 */
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { CodeLanguage } from "./code-language";
import type * as Highlight from "./highlight";

export { codeLanguage, type CodeLanguage } from "./code-language";

type HighlightModule = typeof Highlight;

let loaded: HighlightModule | null = null;
let loading: Promise<HighlightModule> | null = null;
const listeners = new Set<() => void>();

/** Start loading the highlighter (idempotent); resolves with the module. */
export function loadHighlighter(): Promise<HighlightModule> {
  loading ??= import("./highlight").then(
    (mod) => {
      loaded = mod;
      for (const listener of listeners) listener();
      return mod;
    },
    (error: unknown) => {
      loading = null; // a later mount may try again (e.g. after a network blip)
      throw error;
    },
  );
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The highlighter once loaded, else null (always null during server render and hydration). */
function useHighlighter(): HighlightModule | null {
  const mod = useSyncExternalStore(
    subscribe,
    () => loaded,
    () => null,
  );
  useEffect(() => {
    if (loaded) return;
    // A failed chunk load (a network blip, a slow dev compile) is retried with backoff, so code
    // shown on screen still gets its colours; the plain text stays readable meanwhile.
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = (n: number) => {
      loadHighlighter().catch(() => {
        if (!cancelled && n < MAX_RETRIES) timer = setTimeout(() => attempt(n + 1), 1000 * 2 ** n);
      });
    };
    attempt(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);
  return mod;
}

const MAX_RETRIES = 4;

/**
 * `highlight(code, language)`: highlighted spans when the highlighter has loaded, the plain text
 * until then.
 */
export function useHighlight(): (code: string, language: CodeLanguage) => ReactNode[] {
  const mod = useHighlighter();
  return mod ? mod.highlightNodes : plain;
}

function plain(code: string): ReactNode[] {
  return [code];
}

/** A read-only code block with Hoist syntax colours (same markup as lib/mdx/highlight.tsx). */
export function HighlightedCode({
  code,
  language = "javascript",
  className = "",
  label,
}: {
  code: string;
  language?: CodeLanguage;
  className?: string;
  /** Accessible name, e.g. "Program to read". */
  label?: string;
}) {
  const highlight = useHighlight();
  return (
    <pre
      className={`rounded-card border border-border bg-surface p-3 text-code leading-relaxed whitespace-pre-wrap break-words ${className}`}
      aria-label={label}
    >
      <code>{highlight(code.replace(/\n$/, ""), language)}</code>
    </pre>
  );
}
