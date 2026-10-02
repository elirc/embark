// inline.js: bold, italic, code and links inside one line of text.

export function inline(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\b_(.+?)_\b/g, "<em>$1</em>");
}
