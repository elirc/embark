/**
 * Remark plugin: wrap the first occurrence of each glossary term's title in prose with
 * `<Term slug="…">` (SPEC 5.4: "Glossary terms in prose show a definition on hover or focus and
 * link to /reference"). A term the prose already links to (`[console](/reference/console)`)
 * counts as used. Text inside code, links, headings and JSX is left alone.
 *
 * `used` is shared across every document of a page, so a term is wrapped once per lesson.
 */

interface Node {
  type: string;
  value?: string;
  url?: string;
  children?: Node[];
  name?: string;
  attributes?: unknown[];
}

export interface GlossaryLinkOptions {
  terms: { slug: string; title: string }[];
  used: Set<string>;
}

const SKIP = new Set([
  "link",
  "linkReference",
  "inlineCode",
  "code",
  "heading",
  "mdxJsxTextElement",
  "mdxJsxFlowElement",
  "mdxTextExpression",
  "mdxFlowExpression",
  "html",
]);

const REFERENCE = /^\/reference\/([a-z0-9-]+)\/?$/;

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matcher for a term title as a whole word (case-insensitive). */
export function termPattern(title: string): RegExp {
  return new RegExp(`(?<![\\w.$-])${escapeRegExp(title)}(?![\\w$-]|\\.\\w)`, "i");
}

function collectLinked(node: Node, used: Set<string>) {
  if (node.type === "link" && node.url) {
    const m = REFERENCE.exec(node.url);
    if (m) used.add(m[1]!);
  }
  node.children?.forEach((c) => collectLinked(c, used));
}

function termNode(slug: string, text: string): Node {
  return {
    type: "mdxJsxTextElement",
    name: "Term",
    attributes: [{ type: "mdxJsxAttribute", name: "slug", value: slug }],
    children: [{ type: "text", value: text }],
  };
}

function wrapInText(
  parent: Node,
  terms: { slug: string; title: string; re: RegExp }[],
  used: Set<string>,
) {
  const children = parent.children;
  if (!children) return;
  for (let i = 0; i < children.length; i++) {
    const child = children[i]!;
    if (SKIP.has(child.type)) continue;
    if (child.type !== "text") {
      wrapInText(child, terms, used);
      continue;
    }
    const text = child.value ?? "";
    let best: { index: number; length: number; slug: string } | null = null;
    for (const term of terms) {
      if (used.has(term.slug)) continue;
      const m = term.re.exec(text);
      if (m && (best === null || m.index < best.index)) {
        best = { index: m.index, length: m[0].length, slug: term.slug };
      }
    }
    if (!best) continue;
    used.add(best.slug);
    const before = text.slice(0, best.index);
    const matched = text.slice(best.index, best.index + best.length);
    const after = text.slice(best.index + best.length);
    const replacement: Node[] = [];
    if (before) replacement.push({ type: "text", value: before });
    replacement.push(termNode(best.slug, matched));
    if (after) replacement.push({ type: "text", value: after });
    children.splice(i, 1, ...replacement);
    // Continue with the text after the term (it may hold other terms).
    i += replacement.length - (after ? 2 : 1);
  }
}

export function remarkGlossaryLinks(options: GlossaryLinkOptions) {
  // Longer titles first, so "console.log" wins over "console" at the same spot.
  const terms = [...options.terms]
    .sort((a, b) => b.title.length - a.title.length)
    .map((t) => ({ ...t, re: termPattern(t.title) }));
  return () => (tree: Node) => {
    collectLinked(tree, options.used);
    if (terms.length > 0) wrapInText(tree, terms, options.used);
  };
}
