// render.js: turns Markdown text into HTML for the preview.
import { escapeHtml } from "./escape.js";
import { parseBlocks } from "./blocks.js";
import { inline } from "./inline.js";

function formatText(text) {
  return inline(escapeHtml(text));
}

export function renderBlock(block) {
  if (block.type === "heading") {
    return `<h${block.level}>${formatText(block.text)}</h${block.level}>`;
  }
  if (block.type === "list") {
    const items = block.items.map((item) => `<li>${formatText(item)}</li>`);
    return `<ul>${items.join("")}</ul>`;
  }
  if (block.type === "code") {
    return `<pre><code>${escapeHtml(block.lines.join("\n"))}</code></pre>`;
  }
  return `<p>${formatText(block.text)}</p>`;
}

export function renderMarkdown(source) {
  return parseBlocks(source).map(renderBlock).join("\n");
}
