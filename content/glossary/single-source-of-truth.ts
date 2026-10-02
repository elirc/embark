import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "single-source-of-truth",
  title: "Single source of truth",
  definition:
    "The one place a program keeps a piece of data, which every other part reads from. On a page it is usually a `state` object: the page is drawn from it by a [render](/reference/render) function and never read back as data. Values that can be worked out, such as a total, are calculated from it instead of stored twice.",
  example: {
    files: {
      "main.js":
        'const state = { items: ["tea", "rice"] };\n// The count is worked out, not stored, so it always agrees.\nconst describe = () => `${state.items.length} items: ${state.items.join(", ")}`;\nconsole.log(describe());\nstate.items.push("figs");\nconsole.log(describe());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Keeping the same data in two places, such as an array and a separate counter, and updating only one of them.",
    "Reading data back from the page, for example parsing a label's text, instead of from the state.",
  ],
  lessons: ["the-dom/rendering-from-state"],
});
