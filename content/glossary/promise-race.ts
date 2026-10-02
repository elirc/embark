import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise-race",
  title: "Promise.race",
  definition:
    "`Promise.race(promises)` settles as soon as the first promise in the array settles, and copies its outcome, fulfilled or rejected. Racing a request against a timer that rejects gives the request a time limit. The losing promises are not stopped; their outcomes are ignored.",
  example: {
    files: {
      "main.js":
        'function timeout(ms) {\n  return new Promise((resolve, reject) => {\n    setTimeout(() => reject(new Error(`No answer after ${ms} ms`)), ms);\n  });\n}\nconst slow = new Promise((resolve) => setTimeout(() => resolve("answer"), 800));\n\ntry {\n  console.log(await Promise.race([slow, timeout(200)]));\n} catch (error) {\n  console.log(error.message);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting the losing request to be cancelled. It keeps running; cancel it with an [AbortController](/reference/abort-controller).",
    "Racing against a timer that fulfils instead of rejecting, so a timeout looks like a successful answer.",
  ],
  lessons: ["async/promise-combinators"],
});
