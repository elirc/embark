import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "capture-group",
  title: "Capture group",
  definition:
    "Round brackets in a [regular expression](/reference/regular-expression) that remember the part of the match inside them. Numbered groups are read as `match[1]`, `match[2]`; named groups, written `(?<name>...)`, as `match.groups.name`. In `replace`, `$1` or `$<name>` puts a group back into the new text.",
  example: {
    files: {
      "main.js":
        'const match = "Room 12B".match(/Room (?<number>\\d+)(?<wing>[A-Z])/);\nconsole.log(match.groups.number, match.groups.wing);\nconsole.log("Lee, Ana".replace(/(\\w+), (\\w+)/, "$2 $1"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Reading `match.groups` when `match` is `null` because nothing matched. Check for null first.",
    "Expecting `match` with the `g` flag to keep the groups. Use `matchAll` for every match with its groups.",
  ],
  lessons: ["modern-javascript/regular-expressions"],
});
