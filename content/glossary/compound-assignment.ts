import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "compound-assignment",
  title: "Compound assignment",
  definition:
    "A short way to change a variable using its own value: `x += 5` means `x = x + 5`. The same works with `-=`, `*=`, `/=` and `%=`. The variable must be declared with `let`.",
  example: {
    files: {
      "main.js": "let coins = 10;\ncoins += 5;\ncoins *= 2;\nconsole.log(coins);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing `=+` instead of `+=`. `x =+ 5` sets x to 5.",
    "Using compound assignment on a `const`, which stops with a TypeError.",
  ],
  lessons: ["first-steps/numbers"],
});
