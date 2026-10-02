// Markdown renderer: main.js connects the page to your modules.
// The page is in index.html. Lines 1 and 2 are locked.
import { renderMarkdown } from "./render.js";

const source = document.querySelector("#source");
const preview = document.querySelector("#preview");

function showPreview() {
  preview.innerHTML = renderMarkdown(source.value);
}

source.addEventListener("input", showPreview);
showPreview();
