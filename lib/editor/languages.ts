/**
 * The editor's language packs, loaded per language on demand (milestone 12, performance).
 *
 * `@codemirror/lang-html` brings the HTML, CSS and JavaScript parsers; most editors show only
 * JavaScript. Each language is imported the first time a file of that language is about to be
 * shown: lib/editor/LazyCodeEditor.tsx waits for the languages of its initial files before the
 * editor first renders (so the first paint is highlighted, as before), and CodeEditor keeps the
 * language in a compartment, so a file whose language arrives later (a file added by a later
 * project step) is highlighted as soon as it has loaded.
 */
import type { Extension } from "@codemirror/state";
import { languageOf, type EditorLanguage } from "./language-of";

type Factory = () => Extension;

const loaded: Partial<Record<EditorLanguage, Factory>> = { text: () => [] };
const loading = new Map<EditorLanguage, Promise<void>>();
const listeners = new Set<() => void>();

function importLanguage(language: EditorLanguage): Promise<Factory> {
  switch (language) {
    case "javascript":
      return import("@codemirror/lang-javascript").then((m) => () => m.javascript());
    case "html":
      return import("@codemirror/lang-html").then((m) => () => m.html());
    case "css":
      return import("@codemirror/lang-css").then((m) => () => m.css());
    default:
      return Promise.resolve(() => []);
  }
}

/** Load one language (idempotent; a failed load is retried on the next call). */
export function loadLanguage(language: EditorLanguage): Promise<void> {
  if (loaded[language]) return Promise.resolve();
  let pending = loading.get(language);
  if (!pending) {
    pending = importLanguage(language).then(
      (factory) => {
        loaded[language] = factory;
        loading.delete(language);
        for (const listener of listeners) listener();
      },
      (error: unknown) => {
        loading.delete(language);
        throw error;
      },
    );
    loading.set(language, pending);
  }
  return pending;
}

/** Load the languages of these file paths. */
export function loadLanguagesFor(paths: Iterable<string>): Promise<void> {
  const languages = new Set([...paths].map(languageOf));
  return Promise.all([...languages].map(loadLanguage)).then(() => {});
}

/** True when every language these paths need has loaded. */
export function languagesReadyFor(paths: Iterable<string>): boolean {
  for (const path of paths) if (!loaded[languageOf(path)]) return false;
  return true;
}

/** Called after any language finishes loading. */
export function subscribeLanguages(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The language support for a path, or nothing until its language has loaded. */
export function languageExtension(path: string): Extension {
  return loaded[languageOf(path)]?.() ?? [];
}
