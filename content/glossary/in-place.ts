import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "in-place",
  title: "In-place algorithm",
  definition:
    "An algorithm that rearranges the items inside the array it was given instead of building a new one, so it needs almost no extra memory. Every variable that refers to the array sees the change. Swapping two positions, `[list[i], list[j]] = [list[j], list[i]]`, is the basic move.",
  example: {
    files: {
      "main.js":
        'const letters = ["a", "b", "c", "d"];\nconst same = letters;\nlet i = 0;\nlet j = letters.length - 1;\nwhile (i < j) {\n  [letters[i], letters[j]] = [letters[j], letters[i]];\n  i++;\n  j--;\n}\nconsole.log(letters);\nconsole.log(same);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Swapping with `list[i] = list[j]; list[j] = list[i];`, which copies one value over the other and loses it.",
    "Changing an array in place when the caller still needs the original order. Copy it first with `[...list]` if so.",
  ],
  lessons: ["algorithms/string-and-array-patterns"],
});
