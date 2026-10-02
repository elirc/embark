// Small text helpers that any file can import.
export function capitalize(word) {
  return word[0].toUpperCase() + word.slice(1);
}

export default function shorten(text, max) {
  return text.length <= max ? text : `${text.slice(0, max)}…`;
}
