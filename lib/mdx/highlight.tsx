/**
 * Static syntax highlighting for code shown outside the editor (prose code blocks, predict and
 * blanks code views, order-puzzle lines). Uses the same Lezer parsers and syntax tokens as the
 * editor, renders plain spans, and runs on the server or the client.
 *
 * Client components use lib/mdx/highlight-client.tsx instead, which loads this module (and the
 * parsers, which pull in CodeMirror's language core) after hydration rather than in the first load.
 */
import { cssLanguage } from "@codemirror/lang-css";
import { htmlLanguage } from "@codemirror/lang-html";
import { javascriptLanguage } from "@codemirror/lang-javascript";
import { highlightCode, tagHighlighter, type Tag } from "@lezer/highlight";
import type { ReactNode } from "react";
import { SYNTAX_CLASSES, SYNTAX_TAGS, type SyntaxRole } from "@/lib/editor/syntax-tags";
import type { CodeLanguage } from "./code-language";

export { codeLanguage, type CodeLanguage } from "./code-language";

const highlighter = tagHighlighter(
  (Object.entries(SYNTAX_TAGS) as unknown as [SyntaxRole, readonly Tag[]][]).map(
    ([role, tags]) => ({
      tag: tags as never,
      class: SYNTAX_CLASSES[role],
    }),
  ),
);

function parserFor(language: CodeLanguage) {
  if (language === "javascript") return javascriptLanguage.parser;
  if (language === "html") return htmlLanguage.parser;
  if (language === "css") return cssLanguage.parser;
  return null;
}

/** Highlighted spans for `code` (one string per run of text, `"\n"` between lines). */
export function highlightNodes(code: string, language: CodeLanguage): ReactNode[] {
  const parser = parserFor(language);
  if (!parser) return [code];
  const nodes: ReactNode[] = [];
  let key = 0;
  highlightCode(
    code,
    parser.parse(code),
    highlighter,
    (text, classes) => {
      nodes.push(
        classes ? (
          <span key={key++} className={classes}>
            {text}
          </span>
        ) : (
          text
        ),
      );
    },
    () => {
      nodes.push("\n");
    },
  );
  return nodes;
}

/**
 * Highlighted spans per line (milestone 12, performance round 2: the landing editor's static
 * first paint, lib/editor/StaticCodeEditor.tsx). `lines[i]` holds line i + 1's spans.
 */
export function highlightLines(code: string, language: CodeLanguage): ReactNode[][] {
  const parser = parserFor(language);
  if (!parser) return code.split("\n").map((line) => [line]);
  const lines: ReactNode[][] = [[]];
  let key = 0;
  highlightCode(
    code,
    parser.parse(code),
    highlighter,
    (text, classes) => {
      lines[lines.length - 1]!.push(
        classes ? (
          <span key={key++} className={classes}>
            {text}
          </span>
        ) : (
          text
        ),
      );
    },
    () => {
      lines.push([]);
    },
  );
  return lines;
}

/** A read-only code block with Hoist syntax colours. */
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
  return (
    <pre
      className={`rounded-card border border-border bg-surface p-3 text-code leading-relaxed whitespace-pre-wrap break-words ${className}`}
      aria-label={label}
    >
      <code>{highlightNodes(code.replace(/\n$/, ""), language)}</code>
    </pre>
  );
}
