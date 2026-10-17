/**
 * Handbook Markdown to React on the server, through the app's MDX pipeline (next-mdx-remote's
 * `compileMDX` with remark-gfm, as lib/mdx/render.tsx) in plain Markdown mode: the docs are
 * CommonMark + GFM, not MDX, so `{`, `<T>` and the like in prose are text, never code.
 */
import "server-only";
import { compileMDX } from "next-mdx-remote/rsc";
import type { ReactElement } from "react";
import remarkGfm from "remark-gfm";
import { handbookComponents } from "./components";
import { getHandbook } from "./loader";
import { remarkHandbook } from "./remark-handbook";

const components = handbookComponents();

/**
 * Render `markdown` written in `fromFile` (relative to docs/, for resolving its relative links).
 * A document that cannot be compiled renders a short notice instead of breaking the page.
 */
export function renderHandbookMarkdown(markdown: string, fromFile: string): Promise<ReactElement> {
  return renderMarkdown(markdown, fromFile, getHandbook().files);
}

/** `renderHandbookMarkdown` against an explicit file-to-slug map (tests use a fixture map). */
export async function renderMarkdown(
  markdown: string,
  fromFile: string,
  files: ReadonlyMap<string, string>,
): Promise<ReactElement> {
  try {
    const { content } = await compileMDX({
      source: markdown,
      components: components as never,
      options: {
        mdxOptions: {
          format: "md",
          remarkPlugins: [remarkGfm, [remarkHandbook, { fromFile, files }]] as never,
        },
      },
    });
    return content;
  } catch (error) {
    const detail =
      process.env.NODE_ENV === "production"
        ? ""
        : ` (${error instanceof Error ? error.message.split("\n")[0] : String(error)})`;
    return <p className="my-3 text-muted">This text could not be displayed{detail}.</p>;
  }
}
