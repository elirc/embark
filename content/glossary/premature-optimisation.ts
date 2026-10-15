import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "premature-optimisation",
  title: "Premature optimisation",
  definition:
    "Making code faster before you know it is slow, usually at the cost of making it harder to read. Write the clear version first, measure or count where the time really goes, and only then speed up that part.",
  example: {
    files: {
      "main.js":
        '// Three items: the clear version is plenty fast.\nconst sizes = ["S", "M", "L"];\nconsole.log(sizes.includes("M"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Replacing a short, readable loop over a handful of items with something clever and hard to follow.",
  ],
  lessons: ["debugging-and-testing/performance-and-big-o"],
});
