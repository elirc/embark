// render.js: turns data into text. It reads, it never changes.
export function formatBook(book) {
  return `${book.read ? "[x]" : "[ ]"} ${book.title} (${book.pages} pages)`;
}

export function formatLog(list, pages) {
  return [...list.map(formatBook), `Pages read: ${pages}`].join("\n");
}
