import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "serialization",
  title: "Serialization",
  definition:
    "Turning a value into text (or bytes) so it can be saved or sent to another program, and later rebuilt. In JavaScript the usual format is [JSON](/reference/json): `JSON.stringify` serializes and `JSON.parse` reads the text back.",
  example: {
    files: {
      "main.js":
        'const settings = { theme: "dark", volume: 7 };\nconst saved = JSON.stringify(settings);\nconsole.log(typeof saved, saved);\nconst loaded = JSON.parse(saved);\nconsole.log(loaded.volume);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Saving the object itself where text is needed, so it shows as `[object Object]`. Serialize it with `JSON.stringify` first.",
  ],
  lessons: ["arrays-and-objects/json"],
});
