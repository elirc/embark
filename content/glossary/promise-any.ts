import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise-any",
  title: "Promise.any",
  definition:
    "`Promise.any(promises)` fulfils with the value of the first promise that fulfils, skipping rejections. Only when every promise rejects does it reject, with an `AggregateError` whose `errors` array holds every reason.",
  example: {
    files: {
      "main.js":
        'function later(value, ms, fails) {\n  return new Promise((resolve, reject) => {\n    setTimeout(() => (fails ? reject(new Error(value)) : resolve(value)), ms);\n  });\n}\n\nconst first = await Promise.any([\n  later("mirror A is down", 50, true),\n  later("mirror B answered", 200, false),\n]);\nconsole.log(first);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Confusing it with [Promise.race](/reference/promise-race), which also settles on the first rejection.",
    "Reading `error.message` and expecting the individual reasons. They are in `error.errors`.",
  ],
  lessons: ["async/promise-combinators"],
});
