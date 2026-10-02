/**
 * Static syntax highlighting for code shown outside the editor (prose code blocks, predict and
 * blanks code views, order-puzzle lines). Uses the same Lezer parsers and syntax tokens as the
 * editor, renders plain spans, and runs on the server or the client.
 */
import { cssLanguage } from "@codemirror/lang-css";
import { htmlLanguage } from "@codemirror/lang-html";
import { javascriptLanguage } from "@codemirror/lang-javascript";
import { highlightCode, tagHighlighter, type Tag } from "@lezer/highlight";
import type { ReactNode } from "react";
import { SYNTAX_CLASSES, SYNTAX_TAGS, type SyntaxRole } from "@/lib/editor/syntax-tags";

export type CodeLanguage = "javascript" | "html" | "css" | "text";

const highlighter = tagHighlighter(
  (Object.entries(SYNTAX_TAGS) as unknown as [SyntaxRole, readonly Tag[]][]).map(
    ([role, tags]) => ({
      tag: tags as never,
      class: SYNTAX_CLASSES[role],
    }),
  ),
);

/** Map a fence info string or file name to a language. */
export function codeLanguage(hint: string | undefined): CodeLanguage {
  const h = (hint ?? "").toLowerCase().replace(/^language-/, "");
  const ext = h.includes(".") ? h.split(".").pop()! : h;
  if (["js", "javascript", "mjs", "jsx"].includes(ext)) return "javascript";
  if (["html", "htm"].includes(ext)) return "html";
  if (ext === "css") return "css";
  return "text";
}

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
