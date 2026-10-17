/**
 * Remark plugin for handbook Markdown (lib/handbook/render.tsx):
 *
 * - relative links between docs files become `/handbook/<slug>#anchor` (`../` resolved);
 *   absolute links and URLs are left alone; links to files that are not handbook pages render
 *   as their text, with no link (the docs set changes while it is written);
 * - every heading gets the GitHub-style id the loader's table of contents uses (one slugger per
 *   document, in document order), and H1s after the title are demoted to H2 so a page has one
 *   H1;
 * - raw HTML in the Markdown (`<number>` in a template, `<anonymous>` in prose) is shown as
 *   text rather than dropped or rendered.
 *
 * Nodes are typed locally (as in lib/mdx/remark-glossary.ts) rather than through mdast's types.
 */
import { createSlugger, resolveDocLink } from "./parse";

interface Node {
  type: string;
  value?: string;
  url?: string;
  depth?: number;
  children?: Node[];
  data?: { hProperties?: Record<string, unknown> } & Record<string, unknown>;
}

export interface HandbookRemarkOptions {
  /** The file being rendered, relative to docs/ ("08-system-design/01-approaching-a-design.md"). */
  fromFile: string;
  /** Every handbook file (relative to docs/) to its slug. */
  files: ReadonlyMap<string, string>;
  /** Called for each link whose target is not a handbook page (for tests and diagnostics). */
  onMissing?: (target: string) => void;
}

function textOf(node: Node): string {
  if (typeof node.value === "string") return node.value;
  return (node.children ?? []).map(textOf).join("");
}

export function remarkHandbook({ fromFile, files, onMissing }: HandbookRemarkOptions) {
  return (tree: Node) => {
    const slug = createSlugger();
    const visit = (node: Node) => {
      const children = node.children;
      if (!children) return;
      for (let i = 0; i < children.length; i++) {
        const child = children[i]!;
        if (child.type === "html") {
          const value = child.value ?? "";
          if (/^\s*<!--[\s\S]*-->\s*$/.test(value)) {
            children.splice(i, 1);
            i--;
            continue;
          }
          // Block HTML becomes a paragraph of text; inline HTML becomes text in place.
          children[i] =
            node.type === "root" || node.type === "blockquote" || node.type === "listItem"
              ? { type: "paragraph", children: [{ type: "text", value }] }
              : { type: "text", value };
          continue;
        }
        if (child.type === "link" || child.type === "definition") {
          const resolved = resolveDocLink(fromFile, child.url ?? "", files);
          if (resolved.type === "missing") {
            onMissing?.(resolved.target);
            if (child.type === "link") {
              // Keep the text, drop the link.
              const inner = child.children ?? [];
              children.splice(i, 1, ...inner);
              i += inner.length - 1;
              for (const n of inner) visit(n);
              continue;
            }
          } else {
            child.url = resolved.href;
          }
        }
        visit(child);
        if (child.type === "heading") {
          if (child.depth === 1) child.depth = 2;
          child.data = {
            ...child.data,
            hProperties: { ...child.data?.hProperties, id: slug(textOf(child)) },
          };
        }
      }
    };
    visit(tree);
  };
}
