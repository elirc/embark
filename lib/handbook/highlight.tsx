/**
 * Code highlighting for handbook code blocks. JavaScript, HTML and CSS use the app's static
 * highlighter (lib/mdx/highlight.tsx); the handbook also has a lot of TypeScript, JSX and TSX,
 * which get the matching Lezer dialects with the same syntax tokens and classes, so code looks
 * the same as everywhere else in Hoist. Other languages (shell, SQL, mermaid, text diagrams)
 * stay plain.
 */
import { jsxLanguage, tsxLanguage, typescriptLanguage } from "@codemirror/lang-javascript";
import { highlightCode, tagHighlighter, type Tag } from "@lezer/highlight";
import type { ReactNode } from "react";
import { SYNTAX_CLASSES, SYNTAX_TAGS, type SyntaxRole } from "@/lib/editor/syntax-tags";
import { codeLanguage, highlightNodes } from "@/lib/mdx/highlight";

const highlighter = tagHighlighter(
  (Object.entries(SYNTAX_TAGS) as unknown as [SyntaxRole, readonly Tag[]][]).map(
    ([role, tags]) => ({ tag: tags as never, class: SYNTAX_CLASSES[role] }),
  ),
);

const DIALECTS = {
  ts: typescriptLanguage,
  typescript: typescriptLanguage,
  mts: typescriptLanguage,
  cts: typescriptLanguage,
  tsx: tsxLanguage,
  jsx: jsxLanguage,
} as const;

/** The fence language ("ts" from `language-ts`), lower-cased, or "" for none. */
export function fenceLanguage(className: string | undefined): string {
  const m = /(?:^|\s)language-([\w+#.-]+)/.exec(className ?? "");
  return m ? m[1]!.toLowerCase() : "";
}

/** Highlighted nodes for one code block, given its fence language. */
export function highlightFence(code: string, language: string): ReactNode[] {
  const dialect = DIALECTS[language as keyof typeof DIALECTS];
  if (!dialect) return highlightNodes(code, codeLanguage(language));
  const nodes: ReactNode[] = [];
  let key = 0;
  highlightCode(
    code,
    dialect.parser.parse(code),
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
