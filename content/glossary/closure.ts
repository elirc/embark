import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "closure",
  title: "Closure",
  definition:
    "A function together with the variables it remembers from the place where it was created. The function can read and change those variables even after the outer function has returned, which makes closures a way to keep private [state](/reference/state).",
  example: {
    files: {
      "main.js":
        "function makeCounter() {\n  let count = 0;\n  return () => {\n    count = count + 1;\n    return count;\n  };\n}\nconst counter = makeCounter();\nconsole.log(counter());\nconsole.log(counter());\n",
    },
    mode: "console",
  },
  mistakes: [
    "Declaring the remembered variable inside the returned function, so it starts again on every call.",
    "Expecting two functions from two calls of the same maker to share their variables. Each call makes fresh ones.",
  ],
  lessons: ["functions/closures"],
});
