import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "specificity",
  title: "Specificity",
  definition:
    "How the browser decides which CSS rule wins when several set the same property on one element. Each selector gets three counts, compared from the left: ids, then classes (with attribute selectors and pseudo-classes), then tag names (with pseudo-elements). The higher count wins; on a tie, the rule written later wins.",
  example: {
    files: {
      "main.js":
        '// Three rules that colour the same link, with their specificity:\n// a             -> [0, 0, 1]\n// .nav a        -> [0, 1, 1]\n// #menu .nav a  -> [1, 1, 1]  (this one wins)\nconst counts = [[0, 0, 1], [0, 1, 1], [1, 1, 1]];\nconsole.log(counts.map((c) => c.join("-")).join(" < "));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Adding up the three counts. One id beats any number of classes, so [1, 0, 0] wins over [0, 12, 0].",
    "Expecting the rule written last to win when the selectors differ. Order only breaks a tie in specificity.",
  ],
  lessons: [],
});
