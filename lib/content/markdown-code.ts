/**
 * Content tooling pass 3: blank out Markdown code (fenced blocks and inline code spans) so link
 * checks do not read examples such as `<a href="/about">` or `[home](/)` inside code as links.
 * Blanked characters become spaces and newlines are kept, so positions and line numbers of the
 * remaining text do not move.
 */

const blank = (text: string) => text.replace(/[^\n]/g, " ");

/** Replace fenced code blocks (``` or ~~~, CommonMark rules for the closing fence) with blanks. */
function stripFences(markdown: string): string {
  const lines = markdown.split("\n");
  let fence: { char: string; length: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!fence) {
      const open = /^ {0,3}(`{3,}|~{3,})/.exec(line);
      // A backtick fence's info string may not contain backticks.
      if (open && !(open[1]![0] === "`" && line.slice(open[0].length).includes("`"))) {
        fence = { char: open[1]![0]!, length: open[1]!.length };
        lines[i] = blank(line);
      }
      continue;
    }
    const close = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
    if (close && close[1]![0] === fence.char && close[1]!.length >= fence.length) fence = null;
    lines[i] = blank(line);
  }
  return lines.join("\n");
}

/**
 * Replace inline code spans with blanks: a run of n backticks opens a span that the next run of
 * exactly n backticks closes (a span does not cross a blank line). Unmatched runs stay as text.
 */
function stripSpans(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] !== "`") {
      out += text[i];
      i++;
      continue;
    }
    let n = 0;
    while (text[i + n] === "`") n++;
    let j = i + n;
    let close = -1;
    while (j < text.length) {
      if (text[j] === "\n" && text[j + 1] === "\n") break;
      if (text[j] === "`") {
        let m = 0;
        while (text[j + m] === "`") m++;
        if (m === n) {
          close = j;
          break;
        }
        j += m;
        continue;
      }
      j++;
    }
    if (close === -1) {
      out += text.slice(i, i + n);
      i += n;
      continue;
    }
    out += blank(text.slice(i, close + n));
    i = close + n;
  }
  return out;
}

/** The Markdown/MDX text with every fenced code block and inline code span blanked out. */
export function stripMarkdownCode(markdown: string): string {
  return stripSpans(stripFences(markdown));
}
