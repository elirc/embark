/**
 * Components available to content MDX (lesson sections, exercise prompts, project steps,
 * quiz prompts). Authors may use plain Markdown plus:
 *
 * - `<Term slug="variable">variables</Term>`: a glossary term (also made automatically for links
 *   to `/reference/<slug>` and for the first mention of a lesson's glossary terms);
 * - `<Callout kind="note" | "tip" | "warning" title="…">…</Callout>`;
 * - `<Kbd>Ctrl</Kbd>`.
 *
 * Code fences are highlighted with the syntax tokens (`js`, `html`, `css`; no language = plain).
 */
import Link from "next/link";
import { isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { Kbd } from "@/components/ui/Kbd";
import { codeLanguage, highlightNodes } from "./highlight";
import { TermLink } from "./Term";

export interface TermInfo {
  slug: string;
  title: string;
  definition: ReactNode;
}

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const code = isValidElement(children)
    ? (children as ReactElement<{ className?: string; children?: ReactNode }>)
    : null;
  const className = code?.props.className;
  const text = textOf(code ? code.props.children : children).replace(/\n$/, "");
  const language = codeLanguage(className);
  // Lines wrap as before; a token that cannot (a long URL or identifier) breaks rather than
  // widening the block's min-content width, which pushed narrow cards and cheat sheets past
  // a 360 px screen (audit catalogue-12). Anything still too wide scrolls inside the block.
  return (
    <pre
      className="my-4 max-w-full overflow-x-auto rounded-card border border-border bg-surface p-3 text-code leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap"
      data-language={language}
    >
      <code>{highlightNodes(text, language)}</code>
    </pre>
  );
}

const CALLOUT_LABEL = { note: "Note", tip: "Tip", warning: "Watch out" } as const;

export function Callout({
  kind = "note",
  title,
  children,
}: {
  kind?: keyof typeof CALLOUT_LABEL;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <aside
      className="my-4 rounded-card border border-border border-l-4 border-l-accent bg-surface px-4 py-3"
      aria-label={title ?? CALLOUT_LABEL[kind] ?? "Note"}
    >
      <p className="font-medium">{title ?? CALLOUT_LABEL[kind] ?? "Note"}</p>
      <div className="[&>p:first-child]:mt-1 [&>p:last-child]:mb-0">{children}</div>
    </aside>
  );
}

const REFERENCE = /^\/reference\/([a-z0-9-]+)\/?$/;

/** Build the MDX component map; `terms` resolves glossary slugs to their definitions. */
export function mdxComponents(terms: Map<string, TermInfo>) {
  const Term = ({ slug, children }: { slug: string; children?: ReactNode }) => {
    const term = terms.get(slug);
    if (!term) return <>{children}</>;
    return (
      <TermLink slug={term.slug} title={term.title} definition={term.definition}>
        {children ?? term.title}
      </TermLink>
    );
  };
  return {
    p: (props: ComponentProps<"p">) => <p className="my-3" {...props} />,
    ul: (props: ComponentProps<"ul">) => (
      <ul className="my-3 list-disc space-y-1 pl-6" {...props} />
    ),
    ol: (props: ComponentProps<"ol">) => (
      <ol className="my-3 list-decimal space-y-1 pl-6" {...props} />
    ),
    li: (props: ComponentProps<"li">) => <li className="pl-1" {...props} />,
    h2: (props: ComponentProps<"h2">) => <h2 className="mt-6 mb-2 text-xl font-bold" {...props} />,
    h3: (props: ComponentProps<"h3">) => <h3 className="mt-5 mb-2 text-lg font-bold" {...props} />,
    h4: (props: ComponentProps<"h4">) => <h4 className="mt-4 mb-2 font-bold" {...props} />,
    strong: (props: ComponentProps<"strong">) => <strong className="font-semibold" {...props} />,
    blockquote: (props: ComponentProps<"blockquote">) => (
      <blockquote className="my-3 border-l-4 border-border pl-4 text-muted" {...props} />
    ),
    hr: () => <hr className="my-6 border-border" />,
    // GFM tables (remark-gfm): wide tables scroll inside their box, never the page.
    table: (props: ComponentProps<"table">) => (
      <div className="my-4 max-w-full overflow-x-auto" tabIndex={0}>
        <table className="w-full border-collapse text-sm" {...props} />
      </div>
    ),
    th: (props: ComponentProps<"th">) => (
      <th className="border-b border-border px-2 py-1.5 text-left font-semibold" {...props} />
    ),
    td: (props: ComponentProps<"td">) => (
      <td className="border-b border-border px-2 py-1.5 align-top" {...props} />
    ),
    pre: CodeBlock,
    code: (props: ComponentProps<"code">) =>
      props.className ? (
        <code {...props} />
      ) : (
        <code
          className="rounded border border-border bg-surface box-decoration-clone px-1 text-code"
          {...props}
        />
      ),
    a: ({ href = "", children, ...rest }: ComponentProps<"a">) => {
      const m = REFERENCE.exec(href);
      if (m && terms.has(m[1]!)) return <Term slug={m[1]!}>{children}</Term>;
      if (href.startsWith("/")) {
        return (
          <Link href={href} className="text-accent-text underline underline-offset-2" {...rest}>
            {children}
          </Link>
        );
      }
      return (
        <a href={href} className="text-accent-text underline underline-offset-2" {...rest}>
          {children}
        </a>
      );
    },
    Term,
    Callout,
    Kbd,
  };
}
