import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "separation-of-concerns",
  title: "Separation of concerns",
  definition:
    "Keeping each kind of job in its own place. A small app often has four: state (the data and the functions that change it), logic (pure calculations), render (turning data into what people see) and main (the entry file that wires them together). Imports then point one way, from main down.",
  example: {
    files: {
      "main.js":
        'import { prices } from "./state.js";\nimport { total } from "./logic.js";\nimport { formatTotal } from "./render.js";\n\nconsole.log(formatTotal(total(prices)));\n',
      "state.js": "export const prices = [4, 2.5, 6];\n",
      "logic.js":
        "export function total(list) {\n  return list.reduce((sum, p) => sum + p, 0);\n}\n",
      "render.js":
        "export function formatTotal(amount) {\n  return `Total: ${amount.toFixed(2)}`;\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    "Changing data inside a render function, for example sorting the state array in place.",
    "Putting every helper into one `utils.js` that everything imports.",
    "Importing from `main.js`, which closes a circle.",
  ],
  lessons: ["modern-javascript/structuring-programs"],
});
