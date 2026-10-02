import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "promise-finally",
  title: "finally (promise method)",
  definition:
    "`promise.finally(callback)` runs the callback once the promise settles, whether it was fulfilled or rejected. The callback receives nothing, and the value or error passes through unchanged. Use it for clean-up such as hiding a loading message.",
  example: {
    files: {
      "main.js":
        'console.log("Loading...");\nPromise.resolve("3 new messages")\n  .then((text) => console.log(text))\n  .finally(() => console.log("Loading message hidden"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting the value as an argument. The `finally` callback receives nothing; read the value in `.then`.",
    "Using `finally` instead of `catch`. It does not handle the error, which still rejects the chain.",
  ],
  lessons: ["async/chaining-and-errors"],
});
