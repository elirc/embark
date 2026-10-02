import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "tagged-template",
  title: "Tagged template",
  definition:
    "A [template literal](/reference/template-literal) with a function name straight in front of the backtick, as in ``html`<li>${name}</li>` ``. Instead of building the string, JavaScript calls that [tag function](/reference/tag-function) with the literal text pieces and the values, and uses whatever it returns.",
  example: {
    files: {
      "main.js":
        'function shout(strings, ...values) {\n  let out = strings[0];\n  for (let i = 0; i < values.length; i++) {\n    out += String(values[i]).toUpperCase() + strings[i + 1];\n  }\n  return out;\n}\n\nconst city = "Lima";\nconsole.log(shout`Next stop: ${city}!`);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing brackets, as in ``html(`...`)``. The template is then built first and the function receives one finished string.",
    "Forgetting the last text piece when joining, which drops the text after the final value.",
  ],
  lessons: ["modern-javascript/tagged-templates"],
});
