/**
 * Short plain-text summaries of Markdown for catalogue cards and glossary excerpts. Unlike a
 * blanket "strip every markdown character" pass, this keeps what inline code says (`*`, `=>`,
 * `"Hello, "`), drops tables and code blocks (they never read as a sentence), keeps the first
 * paragraph only, and cuts at a sentence or word boundary.
 */

const CODE = "\u0000";

/** The first prose paragraph of `markdown` as plain text (inline code kept verbatim). */
export function firstParagraph(markdown: string): string {
  const prose = markdown
    .replace(/\r\n?/g, "\n")
    .replace(/```[\s\S]*?```/g, "\n\n")
    // Tables: every line that starts with a pipe.
    .replace(/^[ \t]*\|.*$/gm, "");
  const paragraph =
    prose
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .find((p) => p.length > 0 && !/^#{1,6}\s/.test(p)) ?? "";

  // Protect inline code first, then strip tags, emphasis and block markers from the prose.
  const code: string[] = [];
  const text = paragraph
    .replace(/(`+)([\s\S]*?)\1/g, (_, _ticks: string, inner: string) => {
      // A space that only pads the delimiters (``a`b ``) is not part of the code.
      const value = inner.includes("`") ? inner.trim() : inner.replace(/^ (.*\S.*) $/, "$1");
      // Code with outer spaces (`Hello, `) only makes sense as a quoted string.
      code.push(/^\s|\s$/.test(value) ? `"${value}"` : value);
      return `${CODE}${code.length - 1}${CODE}`;
    })
    .replace(/<\/?[A-Za-z][^>]*>/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:>+|[-*+]|\d+\.)\s+/gm, "")
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, "$2")
    .replace(/(^|[^\w*])[*_](?=\S)([^*_]*?\S)[*_](?![\w*])/g, "$1$2")
    .replace(/\s+/g, " ")
    // No space before punctuation, but leave an ellipsis ("1, 2, 4, ...") alone.
    .replace(/\s+([,;:!?]|\.(?!\.))/g, "$1")
    .trim()
    // A paragraph that introduces a list or table ("returns:") trails off instead.
    .replace(/:$/, "…");
  return text.replace(new RegExp(`${CODE}(\\d+)${CODE}`, "g"), (_, i: string) => code[Number(i)]!);
}

/**
 * Cut `text` to at most `max` characters: at the last full sentence when that keeps at least
 * half of the room (no ellipsis needed), otherwise at the last word boundary with "…".
 */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const room = text.slice(0, max);
  // A sentence ends with . ! or ? straight after a word, quote or bracket (not inside inline
  // code such as `.` or `??`, nor in "...").
  const sentence = /^[\s\S]*[\w"'’)\]][.!?](?=\s)/.exec(room);
  if (sentence && sentence[0].length >= max / 2) return sentence[0];
  const space = room.lastIndexOf(" ", max - 1);
  const cut = (space > max / 3 ? room.slice(0, space) : room.slice(0, max - 1)).replace(
    /[\s,;:([{\-–—]+$/,
    "",
  );
  return /[.!?…]$/.test(cut) ? cut : `${cut}…`;
}

/** First paragraph, plain text, cut to `max` characters on a sentence or word boundary. */
export function markdownSummary(markdown: string, max = 160): string {
  return clip(firstParagraph(markdown), max);
}
