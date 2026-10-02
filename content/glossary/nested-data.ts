import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "nested-data",
  title: "Nested data",
  definition:
    "Objects and arrays that hold other objects and arrays, such as an order with a customer object and an array of item objects. Reach a value deep inside by chaining steps from left to right: `order.customer.address.city`, `order.items[1].product`.",
  example: {
    files: {
      "main.js":
        'const order = {\n  customer: { name: "Ines", address: { city: "Porto" } },\n  items: [{ product: "tea" }, { product: "mug" }],\n};\nconsole.log(order.customer.address.city);\nconsole.log(order.items[1].product);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Skipping a level, as in `order.customer.city` when the city is inside `address`. You get `undefined`.",
    "Reading past a missing step, as in `order.shipping.city`. That stops with `TypeError: Cannot read properties of undefined (reading 'city')`.",
  ],
  lessons: ["arrays-and-objects/nested-data"],
});
