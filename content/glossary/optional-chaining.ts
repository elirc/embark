import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "optional-chaining",
  title: "Optional chaining",
  definition:
    "The `?.` operator: it reads a property (`a?.b`, `a?.[key]`) or calls a function (`a.f?.()`) only when the value before it is not [null](/reference/null) or [undefined](/reference/undefined). Otherwise the whole chain stops and gives `undefined` instead of throwing a TypeError.",
  example: {
    files: {
      "main.js":
        'const order = { id: 7 };\nconsole.log(order.customer?.name);\nconsole.log(order.customer?.name ?? "Guest");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Protecting only the first step: `a?.b.c` still throws when `b` is missing. Each part that may be missing needs its own `?.`.",
    "Using `?.` everywhere, which hides real bugs behind a quiet undefined.",
  ],
  lessons: ["modern-javascript/optional-chaining-and-nullish"],
});
