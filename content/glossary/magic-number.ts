import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "magic-number",
  title: "Magic number",
  definition:
    "A number typed straight into the code with no name to say what it means, such as `0.2` or `86400`. A reader has to guess why it is there, and changing it means hunting for every copy. Give it a name with a [named constant](/reference/named-constant) instead.",
  example: {
    files: {
      "main.js":
        "// Magic: what is 0.2?\nconsole.log(50 * 0.2);\n\n// Named: the number explains itself.\nconst TIP_RATE = 0.2;\nconsole.log(50 * TIP_RATE);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Naming the constant after its value, such as `TWENTY = 20`. Name it after what it means: `MAX_GUESTS`.",
    "Replacing one copy of the number and leaving another copy typed in somewhere else.",
  ],
  lessons: ["debugging-and-testing/naming-and-readability"],
});
