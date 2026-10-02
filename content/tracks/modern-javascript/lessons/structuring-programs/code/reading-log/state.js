// state.js: the data, and the only functions that change it.
export const books = [];

export function addBook(title, pages) {
  books.push({ title, pages, read: false });
}

export function markRead(title) {
  const book = books.find((b) => b.title === title);
  if (book) {
    book.read = true;
  }
}
