import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "circular-import",
  title: "Circular import",
  definition:
    "Two or more files that import from each other, such as `a.js → b.js → a.js`. Hoist stops with an ImportError that names the circle. Move what the files share into a separate file that both import.",
  example: {
    files: {
      "main.js": 'import { describe } from "./orders.js";\n\nconsole.log(describe(2));\n',
      "orders.js":
        'import { formatPrice } from "./prices.js";\n\nexport function describe(count) {\n  return `${count} items: ${formatPrice(count * 300)}`;\n}\n',
      "prices.js":
        'import { CURRENCY } from "./settings.js";\n\nexport function formatPrice(cents) {\n  return `${CURRENCY}${(cents / 100).toFixed(2)}`;\n}\n',
      "settings.js":
        '// Shared values live here, so no file needs to import from orders.js.\nexport const CURRENCY = "£";\n',
    },
    mode: "console",
  },
  mistakes: [
    "Importing a shared constant from the file that also uses your functions, which closes a circle.",
    "Trying to fix a circle by changing the order of the import lines. The circle is still there.",
  ],
  lessons: ["modern-javascript/import-and-export"],
});
