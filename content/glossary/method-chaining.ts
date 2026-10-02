import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "method-chaining",
  title: "Method chaining",
  definition:
    'Calling several methods one after another in a single expression, each on the result of the last: `order.add("tea").add("cake")`. It works when every [method](/reference/method) in the chain gives back an object, which for your own classes means ending the method with `return this;`.',
  example: {
    files: {
      "main.js":
        'class Order {\n  items = [];\n  add(item) {\n    this.items.push(item);\n    return this;\n  }\n}\nconst order = new Order().add("tea").add("cake");\nconsole.log(order.items);\nconsole.log("  Hello ".trim().toUpperCase());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting `return this;`. The method then gives back `undefined`, and the next call in the chain fails with `TypeError: Cannot read properties of undefined`.",
  ],
  lessons: ["objects-and-classes/methods-getters-setters"],
});
