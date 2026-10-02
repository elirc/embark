import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "state",
  title: "State",
  definition:
    "The values a program keeps and updates between steps, such as a score, a count or a balance. State that only one function can reach, like a variable kept in a [closure](/reference/closure), is called private state.",
  example: {
    files: {
      "main.js":
        "function makeScore() {\n  let points = 0; // private state\n  return (gain) => {\n    points = points + gain;\n    return points;\n  };\n}\nconst add = makeScore();\nadd(5);\nconsole.log(add(3));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Keeping state in a variable that every part of the program can change, so a mistake anywhere can break it.",
    "Resetting state by accident, for example by declaring it again inside a function that runs many times.",
  ],
  lessons: ["functions/closures", "the-dom/rendering-from-state"],
});
