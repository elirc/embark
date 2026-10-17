/**
 * Markdown components for handbook pages: the app's prose components (lib/mdx/components.tsx)
 * with the handbook's differences.
 *
 * - Code blocks keep their lines (text diagrams line up) and scroll inside their box, so a wide
 *   diagram never widens the page at 360 px; blocks with long lines are focusable so the
 *   keyboard can scroll them.
 * - Headings carry the ids the remark plugin gives them, clear of the sticky header.
 * - GFM task lists (acceptance criteria) render as a checklist with drawn boxes; the boxes are
 *   decorative, the list is the content.
 * - Links to other handbook pages are client-side links that prefetch only on intent, since a
 *   chapter can hold dozens of them.
 */
import Link from "next/link";
import { isValidElement, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { mdxComponents } from "@/lib/mdx/components";
import { fenceLanguage, highlightFence } from "./highlight";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

/** Longest line that fits a 360 px screen's code box without scrolling (14 px mono). */
const NARROW_LINE = 34;

function CodeBlock({ children }: { children?: ReactNode }) {
  const code = isValidElement(children)
    ? (children as ReactElement<{ className?: string; children?: ReactNode }>)
    : null;
  const language = fenceLanguage(code?.props.className);
  const text = textOf(code ? code.props.children : children).replace(/\n$/, "");
  const longest = text.split("\n").reduce((n, line) => Math.max(n, line.length), 0);
  return (
    <pre
      className="my-4 max-w-full overflow-x-auto rounded-card border border-border bg-surface p-3 text-code leading-relaxed whitespace-pre"
      data-language={language || undefined}
      tabIndex={longest > NARROW_LINE ? 0 : undefined}
    >
      <code>{highlightFence(text, language)}</code>
    </pre>
  );
}

const HEADING = "scroll-mt-24";

export function handbookComponents() {
  const base = mdxComponents(new Map());
  return {
    ...base,
    pre: CodeBlock,
    h2: (props: ComponentProps<"h2">) => (
      <h2 className={`mt-10 mb-3 text-2xl font-bold ${HEADING}`} {...props} />
    ),
    h3: (props: ComponentProps<"h3">) => (
      <h3 className={`mt-8 mb-2 text-xl font-bold ${HEADING}`} {...props} />
    ),
    h4: (props: ComponentProps<"h4">) => (
      <h4 className={`mt-6 mb-2 text-lg font-bold ${HEADING}`} {...props} />
    ),
    h5: (props: ComponentProps<"h5">) => (
      <h5 className={`mt-4 mb-2 font-bold ${HEADING}`} {...props} />
    ),
    h6: (props: ComponentProps<"h6">) => (
      <h6 className={`mt-4 mb-2 font-bold ${HEADING}`} {...props} />
    ),
    ul: ({ className, ...props }: ComponentProps<"ul">) =>
      className?.includes("contains-task-list") ? (
        <ul className="my-3 space-y-2 pl-0" data-checklist="" {...props} />
      ) : (
        <ul className="my-3 list-disc space-y-1 pl-6" {...props} />
      ),
    li: ({ className, ...props }: ComponentProps<"li">) =>
      className?.includes("task-list-item") ? (
        <li className="task-list-item relative list-none pl-7 [&>p]:my-0" data-task="" {...props} />
      ) : (
        <li className="pl-1" {...props} />
      ),
    input: ({ type, checked }: ComponentProps<"input">) =>
      type === "checkbox" ? (
        <span
          aria-hidden
          data-checked={checked ? "true" : "false"}
          className="absolute top-[0.3em] left-0 inline-flex h-4 w-4 items-center justify-center rounded border border-control-border bg-surface text-xs leading-none"
        >
          {checked ? "✓" : null}
        </span>
      ) : null,
    a: ({ href = "", children, ...rest }: ComponentProps<"a">) => {
      const className = "text-accent-text underline underline-offset-2";
      if (href.startsWith("/") && !href.startsWith("//")) {
        return (
          <Link href={href} prefetch={false} className={className} {...rest}>
            {children}
          </Link>
        );
      }
      const external = /^https?:/i.test(href);
      return (
        <a
          href={href}
          className={className}
          {...(external ? { rel: "noopener noreferrer" } : {})}
          {...rest}
        >
          {children}
        </a>
      );
    },
    img: ({ alt }: ComponentProps<"img">) => (alt ? <span>{alt}</span> : null),
  };
}
