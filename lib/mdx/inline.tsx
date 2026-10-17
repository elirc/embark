/**
 * Inline Markdown for short authored strings that are not full MDX documents: hints, task
 * text, quiz option text and explanations, check messages (SPEC 7: "inline MDX allowed").
 * Supports `code`, **bold**, *emphasis* and [links](/reference/term); everything else stays
 * plain text, so no author string can inject markup. Isomorphic.
 *
 * Hints mix prose (with links to glossary terms) and near-solution snippets (SPEC 5.8);
 * `looksLikeCode` tells them apart so snippets render as code blocks.
 */
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { isCodeLikeLink, markdownLinks } from "./code-like-link";

const TOKEN = /(`+)([\s\S]*?)\1|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) out.push(text.slice(last, index));
    const k = `${keyBase}-${key++}`;
    if (match[1] !== undefined) {
      out.push(
        // box-decoration-clone: a chip that wraps keeps its border and padding on every line.
        <code
          key={k}
          className="rounded border border-border bg-surface box-decoration-clone px-1 text-code"
        >
          {match[2]!.replace(/^ (.*) $/, "$1")}
        </code>,
      );
    } else if (match[3] !== undefined) {
      out.push(<strong key={k}>{inline(match[3], k)}</strong>);
    } else if (match[4] !== undefined) {
      out.push(<em key={k}>{inline(match[4], k)}</em>);
    } else if (match[5] !== undefined && isCodeLikeLink(match[5], match[6]!)) {
      // Content tooling pass 4: `[Symbol.toPrimitive](hint)` is code-shaped text, not a link.
      out.push(match[0]);
    } else if (match[5] !== undefined) {
      const href = match[6]!;
      const children = inline(match[5], k);
      out.push(
        href.startsWith("/") ? (
          <Link
            key={k}
            href={href}
            className={
              href.startsWith("/reference/")
                ? "text-foreground underline decoration-accent decoration-dotted decoration-2 underline-offset-4"
                : "text-accent-text underline underline-offset-2"
            }
          >
            {children}
          </Link>
        ) : /^https?:\/\//.test(href) ? (
          <a
            key={k}
            href={href}
            className="text-accent-text underline underline-offset-2"
            rel="noreferrer"
          >
            {children}
          </a>
        ) : (
          <Fragment key={k}>{children}</Fragment>
        ),
      );
    }
    last = index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function renderInline(text: string): ReactNode {
  return <Fragment>{inline(text, "i")}</Fragment>;
}

/**
 * Is this hint a code snippet rather than prose? Snippets span lines, end with a semicolon or
 * are a single call. Prose with a Markdown link is always prose (a code-shaped `[a.b](c)` is not
 * a link; see lib/mdx/code-like-link.ts).
 */
export function looksLikeCode(text: string): boolean {
  const t = text.trim();
  if (markdownLinks(t).length > 0) return false;
  if (t.includes("\n")) return true;
  if (/;\s*$/.test(t)) return true;
  return /^[\w$.]+\(.*\);?$/.test(t);
}
