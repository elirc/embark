// render.js: turns Markdown text into HTML for the preview.
import { escapeHtml } from "./escape.js";

export function renderMarkdown(source) {
  return `<p>${escapeHtml(source)}</p>`;
}
