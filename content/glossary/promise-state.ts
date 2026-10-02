import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise-state",
  title: "Promise state",
  definition:
    "Where a [promise](/reference/promise) is in its life. Every promise starts **pending**. Calling `resolve(value)` makes it **fulfilled** with that value; calling `reject(error)` makes it **rejected** with that error. Fulfilled and rejected are both **settled**, and a settled promise never changes again: later calls to `resolve` or `reject` are ignored.",
  example: {
    files: {
      "main.js":
        'const coin = new Promise((resolve, reject) => {\n  resolve("heads");\n  resolve("tails"); // ignored: already settled\n  reject(new Error("dropped")); // ignored too\n});\ncoin.then((side) => console.log("Landed on", side));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting a second `resolve` call to update the value. A promise settles only once.",
    "Thinking a rejected promise can still fulfil later. Once settled, it stays as it is.",
  ],
  lessons: ["async/promises"],
});
