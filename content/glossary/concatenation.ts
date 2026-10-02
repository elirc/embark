import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "concatenation",
  title: "Concatenation",
  definition:
    'Joining strings end to end with `+`, as in `"Hoi" + "st"`. If one side of `+` is a string, the other side is turned into text and joined too. No spaces are added for you.',
  example: {
    files: {
      "main.js":
        'const first = "Mira";\nconst last = "Okafor";\nconsole.log(first + " " + last);\nconsole.log("Level " + 3);\n',
    },
    mode: "console",
  },
  mistakes: [
    'Forgetting the spaces: `"Hi" + name` gives `HiMira`. Add them inside the strings or as `" "`.',
    'Expecting numbers in quotes to be added: `"2" + "3"` gives `"23"`.',
  ],
  lessons: ["first-steps/strings"],
});
