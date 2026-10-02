/**
 * dom mode: turn the learner's index.html into the page the sandbox frame shows.
 *
 * - Executable `<script>` tags are removed and returned in document order. The sandbox runs
 *   them as modules after the page has parsed (see DECISIONS.md, "Scripts in dom mode").
 *   Inline scripts are padded with blank lines and spaces so their positions match the HTML file.
 * - `<link rel="stylesheet" href="style.css">` pointing at a workspace file becomes an inline
 *   `<style>`; the frame cannot load anything.
 * - `<meta http-equiv="refresh">` and `<base>` are removed (they would navigate or re-root the
 *   frame).
 *
 * This is a tolerant scanner, not a full HTML parser; it skips comments and handles what
 * learners write.
 */
import { lineStarts, positionAt } from "./edits";
import { dirname, joinPath } from "./paths";

export type HtmlScript =
  | { kind: "file"; path: string; line: number }
  | { kind: "inline"; index: number; code: string; line: number };

export interface HtmlIssue {
  message: string;
  line: number;
}

export interface ProcessedHtml {
  html: string;
  scripts: HtmlScript[];
  errors: HtmlIssue[];
  warnings: HtmlIssue[];
}

const JS_TYPES = new Set(["", "module", "text/javascript", "application/javascript"]);

function attr(attrs: string, name: string): string | undefined {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i");
  const m = re.exec(attrs);
  if (m) return m[1] ?? m[2] ?? m[3] ?? "";
  return new RegExp(`(?:^|\\s)${name}(?:\\s|$)`, "i").test(attrs) ? "" : undefined;
}

function isUrl(ref: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith("//");
}

/** Resolve a src/href from the HTML file to a workspace path, or null if it is not one. */
function resolveRef(ref: string, htmlPath: string): string | null {
  if (isUrl(ref)) return null;
  const clean = ref.split(/[?#]/)[0]!;
  return joinPath(dirname(htmlPath), clean);
}

export function processHtml(
  source: string,
  htmlPath: string,
  files: Record<string, string>,
): ProcessedHtml {
  const starts = lineStarts(source);
  const scripts: HtmlScript[] = [];
  const errors: HtmlIssue[] = [];
  const warnings: HtmlIssue[] = [];
  const comments: [number, number][] = [];
  for (const m of source.matchAll(/<!--[\s\S]*?(?:-->|$)/g)) {
    comments.push([m.index, m.index + m[0].length]);
  }
  const inComment = (pos: number) => comments.some(([a, b]) => pos >= a && pos < b);

  const replacements: { start: number; end: number; text: string }[] = [];
  let inlineIndex = 0;

  for (const m of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (inComment(m.index)) continue;
    const attrs = m[1] ?? "";
    const type = (attr(attrs, "type") ?? "").trim().toLowerCase();
    if (!JS_TYPES.has(type)) continue;
    const line = positionAt(starts, m.index).line;
    const src = attr(attrs, "src");
    replacements.push({ start: m.index, end: m.index + m[0].length, text: "" });
    if (src !== undefined) {
      const path = resolveRef(src.trim(), htmlPath);
      if (path === null || path === "") {
        errors.push({
          line,
          message: `Cannot load the script "${src}". Hoist can only load your own files (like "main.js").`,
        });
      } else if (!(path in files)) {
        errors.push({ line, message: `Cannot find the script file "${src}" in your project.` });
      } else {
        scripts.push({ kind: "file", path, line });
      }
    } else {
      const contentStart = m.index + m[0].indexOf(">") + 1;
      const pos = positionAt(starts, contentStart);
      const code = "\n".repeat(pos.line - 1) + " ".repeat(pos.col) + (m[2] ?? "");
      inlineIndex++;
      scripts.push({ kind: "inline", index: inlineIndex, code, line });
    }
  }

  for (const m of source.matchAll(/<link\b([^>]*)>/gi)) {
    if (inComment(m.index)) continue;
    const attrs = m[1] ?? "";
    const rel = (attr(attrs, "rel") ?? "").toLowerCase().split(/\s+/);
    if (!rel.includes("stylesheet")) continue;
    const href = attr(attrs, "href") ?? "";
    const line = positionAt(starts, m.index).line;
    const path = resolveRef(href.trim(), htmlPath);
    if (path && path in files) {
      const css = files[path]!.replace(/<\/style/gi, "<\\/style");
      replacements.push({
        start: m.index,
        end: m.index + m[0].length,
        text: `<style data-hoist-file="${path.replace(/"/g, "&quot;")}">${css}</style>`,
      });
    } else {
      replacements.push({ start: m.index, end: m.index + m[0].length, text: "" });
      warnings.push({
        line,
        message: path
          ? `index.html links to "${href}", which is not in your project, so no styles were loaded from it.`
          : `index.html links to "${href}". Hoist cannot load files from the internet, so it was skipped.`,
      });
    }
  }

  for (const m of source.matchAll(/<meta\b([^>]*)>/gi)) {
    if (inComment(m.index)) continue;
    if ((attr(m[1] ?? "", "http-equiv") ?? "").toLowerCase() === "refresh") {
      replacements.push({ start: m.index, end: m.index + m[0].length, text: "" });
    }
  }
  for (const m of source.matchAll(/<base\b[^>]*>/gi)) {
    if (!inComment(m.index))
      replacements.push({ start: m.index, end: m.index + m[0].length, text: "" });
  }

  replacements.sort((a, b) => a.start - b.start);
  let html = "";
  let cursor = 0;
  for (const r of replacements) {
    if (r.start < cursor) continue;
    html += source.slice(cursor, r.start) + r.text;
    cursor = r.end;
  }
  html += source.slice(cursor);
  return { html, scripts, errors, warnings };
}
