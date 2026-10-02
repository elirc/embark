/**
 * Server-side MDX rendering for content prose (DECISIONS.md, "MDX"): `compileMDX` from
 * next-mdx-remote/rsc with the Hoist components (lib/mdx/components.tsx) and glossary linking.
 *
 * One renderer per page: it carries the set of terms already wrapped, so each glossary term is
 * linked at its first mention in the lesson, not in every section.
 */
import "server-only";
import { compileMDX } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import type { ReactElement, ReactNode } from "react";
import type { GlossaryTerm } from "@/lib/content/schemas";
import { mdxComponents, type TermInfo } from "./components";
import { remarkGlossaryLinks } from "./remark-glossary";

export interface MdxRenderer {
  /** Render one MDX string. Errors render a short notice instead of breaking the page. */
  render(source: string): Promise<ReactElement>;
  /** Glossary terms known to this renderer, with rendered definitions. */
  terms: Map<string, TermInfo>;
}

async function compile(
  source: string,
  components: ReturnType<typeof mdxComponents>,
  remarkPlugins: unknown[] = [],
): Promise<ReactElement> {
  try {
    const { content } = await compileMDX({
      source,
      components: components as never,
      // GFM: pipe tables (cheat sheets, challenge statements), strikethrough, autolinks.
      options: { mdxOptions: { remarkPlugins: [remarkGfm, ...remarkPlugins] as never } },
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

/**
 * @param glossary every term the page may link to (explicit links and `<Term>`)
 * @param autoLink slugs whose first plain-text mention is wrapped automatically
 */
export async function createMdxRenderer({
  glossary,
  autoLink = [],
}: {
  glossary: GlossaryTerm[];
  autoLink?: string[];
}): Promise<MdxRenderer> {
  const terms = new Map<string, TermInfo>();
  const plain = mdxComponents(new Map());
  for (const term of glossary) {
    const definition: ReactNode = await compile(term.definition, plain);
    terms.set(term.slug, { slug: term.slug, title: term.title, definition });
  }
  const components = mdxComponents(terms);
  const used = new Set<string>();
  const linkable = glossary
    .filter((t) => autoLink.includes(t.slug))
    .map((t) => ({ slug: t.slug, title: t.title }));
  return {
    terms,
    render: (source) =>
      compile(source, components, [remarkGlossaryLinks({ terms: linkable, used })]),
  };
}
