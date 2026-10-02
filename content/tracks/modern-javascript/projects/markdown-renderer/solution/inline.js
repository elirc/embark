// inline.js: bold, italic, code and links inside one line of text.

const CODE_SPAN = /(`[^`]+`)/;

function formatPlain(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\b_(.+?)_\b/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
}

export function inline(text) {
  return text
    .split(CODE_SPAN)
    .map((part, index) =>
      index % 2 === 1 ? `<code>${part.slice(1, -1)}</code>` : formatPlain(part),
    )
    .join("");
}
