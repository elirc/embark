import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "persistence",
  title: "Persistence",
  definition:
    "Keeping data beyond the life of one run of a page, so it is still there after a reload or a later visit. In the browser the simplest way is [localStorage](/reference/local-storage): restore the data when the script starts, and save it again every time it changes.",
  example: {
    files: {
      "main.js":
        '// Restore on load, with a starting value for a first visit.\nconst saved = localStorage.getItem("visits");\nconst visits = saved === null ? 0 : Number(saved);\n// Save on change.\nlocalStorage.setItem("visits", visits + 1);\nconsole.log(`Visit number ${visits + 1}`);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Saving data but never reading it back when the page loads, so the page still starts empty.",
    "Saving only when the page closes. Save every time the data changes, so nothing is lost if the tab is closed suddenly.",
  ],
  lessons: ["the-dom/local-storage"],
});
