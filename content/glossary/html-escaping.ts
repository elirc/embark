import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "html-escaping",
  title: "HTML escaping",
  definition:
    "Replacing the characters that mean something in HTML with entities, so that text from data shows as text instead of becoming markup: `&` becomes `&amp;`, `<` becomes `&lt;`, `>` becomes `&gt;`, `\"` becomes `&quot;` and `'` becomes `&#39;`. Escape every outside value before you put it into `innerHTML`.",
  example: {
    files: {
      "main.js":
        'function escapeHtml(text) {\n  return String(text)\n    .replaceAll("&", "&amp;")\n    .replaceAll("<", "&lt;")\n    .replaceAll(">", "&gt;");\n}\n\nconsole.log(escapeHtml("Fish & chips <large>"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Replacing `&` last, which turns every `&lt;` you just made into `&amp;lt;`.",
    "Escaping your own markup as well as the data, so the page shows the tags as text.",
    "Forgetting to escape one value. A tag function that escapes every value removes that risk.",
  ],
  lessons: ["modern-javascript/tagged-templates"],
});
