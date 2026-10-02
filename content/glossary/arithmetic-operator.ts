import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "arithmetic-operator",
  title: "Arithmetic operator",
  definition:
    "An operator that does maths on numbers: `+` (add), `-` (subtract), `*` (multiply), `/` (divide), `%` (remainder) and `**` (to the power of).",
  example: {
    files: {
      "main.js": "console.log(7 + 2, 7 - 2, 7 * 2, 7 / 2, 7 % 2, 7 ** 2);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing `^` for powers. In JavaScript, powers use `**`.",
    "Expecting `7 / 2` to give a whole number. Division gives `3.5`; round it if you need a whole number.",
  ],
  lessons: ["first-steps/numbers"],
});
