import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "regex-flag",
  title: "Regex flag",
  definition:
    "A letter after the closing slash of a [regular expression](/reference/regular-expression) that changes how the whole pattern works: `g` finds every match, `i` ignores capitals, `m` makes `^` and `$` work on each line. Flags combine, as in `/x/gi`.",
  example: {
    files: {
      "main.js":
        'const text = "Owl, owl, OWL";\nconsole.log(text.replace(/owl/, "*"));\nconsole.log(text.replace(/owl/g, "*"));\nconsole.log(text.replace(/owl/gi, "*"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Calling `replace` without `g` and expecting every match to change.",
    "Calling `matchAll` without `g`, which throws a TypeError.",
  ],
  lessons: ["modern-javascript/regular-expressions"],
});
