// html.js: a tag for template literals that escapes every value put into the HTML.

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Turns any value into text that shows as plain text inside HTML.
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

// Keeps the HTML you wrote, and escapes every value that goes between it.
export function html(strings, ...values) {
  let result = strings[0];
  values.forEach((value, i) => {
    result += escapeHtml(value) + strings[i + 1];
  });
  return result;
}
