// render.js: turns Markdown text into HTML for the preview.
import { escapeHtml } from "./escape.js";
import { parseBlocks } from "./blocks.js";

export function renderBlock(block) {
  if (block.type === "heading") {
    return `<h${block.level}>${escapeHtml(block.text)}</h${block.level}>`;
  }
  return `<p>${escapeHtml(block.text)}</p>`;
}

export function renderMarkdown(source) {
  return parseBlocks(source).map(renderBlock).join("\n");
}
