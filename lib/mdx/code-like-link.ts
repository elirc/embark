/**
 * Content tooling pass 4: is `[text](target)` in an authored inline string a Markdown link, or
 * code that happens to have that shape (`[Symbol.toPrimitive](hint)`, `list[0](x)`,
 * `[a, b](...)`)?
 *
 * A link's target is a route (`/reference/term`) or an http(s) URL. When the target has neither a
 * `/` nor an `http` prefix AND the text contains a `.` or a `(` (a member access or a call), the
 * shape is code: the inline renderer (lib/mdx/inline.tsx) keeps it as plain text and the
 * validator (lib/content/standards.ts) does not report it as a broken link. Both import this
 * function so the two never disagree. Dependency-free and isomorphic.
 */

/** A Markdown link: `[text](target)` with no whitespace in the target. */
export const MARKDOWN_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** True when `[text](target)` should be read as code, not as a link. */
export function isCodeLikeLink(text: string, target: string): boolean {
  if (target.includes("/") || /^https?:/i.test(target)) return false;
  return /[.(]/.test(text);
}

/** Every real (non-code-like) Markdown link in `text`: its text and target. */
export function markdownLinks(text: string): { text: string; target: string; raw: string }[] {
  const out: { text: string; target: string; raw: string }[] = [];
  for (const m of text.matchAll(MARKDOWN_LINK)) {
    const [raw, linkText, target] = m as unknown as [string, string, string];
    if (!isCodeLikeLink(linkText, target)) out.push({ text: linkText, target, raw });
  }
  return out;
}
