import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "template-literal",
  title: "Template literal",
  definition:
    "A string written between backticks instead of quotes. Inside it, `${ }` drops in the value of any expression ([interpolation](/reference/interpolation)). It can contain both kinds of quote and run over several lines.",
  example: {
    files: {
      "main.js":
        'const dish = "soup";\nconst bowls = 3;\nconsole.log(`We made ${bowls} bowls of ${dish}.`);\nconsole.log(`Tomorrow: ${bowls * 2} bowls.`);\n',
    },
    mode: "console",
  },
  mistakes: [
    'Using ordinary quotes, as in `"Hi ${name}"`. Only backticks turn on interpolation; quotes print the dollar sign and brackets as they are.',
    "Typing a single quote `'` instead of the backtick key.",
  ],
  lessons: ["first-steps/strings", "modern-javascript/tagged-templates"],
});
