import { defineChallenge } from "@/lib/content/define";

const VALID = {
  id: "A-1001",
  email: "ana@example.com",
  items: [
    { sku: "TEA-1", qty: 2, price: 3.5 },
    { sku: "MUG-4", qty: 1, price: 12 },
  ],
  coupon: "SPRING10",
};

export default defineChallenge({
  id: "validate-order",
  track: "debugging-and-testing",
  title: "Validate an order without crashing",
  difficulty: "hard",
  access: "pro",
  concepts: ["validation", "defensive-code", "typeof", "regular-expressions"],
  statement: `A shop receives orders as JSON from many places: its own site, a phone app, partners' code. Some orders are broken. Write \`validateOrder(order)\` that returns an array of error messages, or \`[]\` when the order is fine. It must **never throw**, whatever it is given.

Check these rules, in this order, and report every problem you find:

1. \`order\` must be a plain object (not \`null\`, not an array, not a number or text). If it is not, return \`["order must be an object"]\` and check nothing else.
2. \`id\` must be a string with at least one character that is not a space: \`"id is required"\`.
3. \`email\` must be a string that matches \`/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/\`: \`"email must look like name@example.com"\`.
4. \`items\` must be an array with at least one item: \`"items must be a non-empty list"\`. If it is not, skip rule 5.
5. For each item, at index \`i\`, in order:
   - if the item is not a plain object: \`"items[i] must be an object"\`, and skip the other checks for this item;
   - \`sku\` must be a non-empty string: \`"items[i].sku is required"\`;
   - if that \`sku\` already appeared in an earlier item \`j\`: \`"items[i].sku repeats items[j]"\` (the first earlier item with that sku);
   - \`qty\` must be a whole number from 1 to 99: \`"items[i].qty must be a whole number from 1 to 99"\`;
   - \`price\` must be a number, not \`NaN\` or \`Infinity\`, and 0 or more: \`"items[i].price must be a number, 0 or more"\`.
6. \`coupon\` is optional. If the order has one (a value other than \`undefined\`), it must be a string of 4 to 10 capital letters or digits: \`"coupon must be 4 to 10 capital letters or digits"\`.

Write the real index in place of \`i\` and \`j\`: \`"items[2].sku repeats items[0]"\`.

\`\`\`js
validateOrder({ id: "A-1001", email: "ana@example.com", items: [{ sku: "TEA-1", qty: 2, price: 3.5 }] });
// []
validateOrder({ id: "", email: "ana.example.com", items: [{ sku: "TEA-1", qty: 0, price: 3.5 }] });
// ["id is required", "email must look like name@example.com",
//  "items[0].qty must be a whole number from 1 to 99"]
validateOrder(null);
// ["order must be an object"]
\`\`\`

The starter trusts its input: it uses truthiness checks and reads properties without checking they exist. Some bad orders slip through, and others make it throw.`,
  functionName: "validateOrder",
  starter: `function validateOrder(order) {
  const errors = [];
  if (!order.id) {
    errors.push("id is required");
  }
  if (!order.email.includes("@")) {
    errors.push("email must look like name@example.com");
  }
  if (order.items.length === 0) {
    errors.push("items must be a non-empty list");
  }
  order.items.forEach((item, i) => {
    if (!item.sku) {
      errors.push(\`items[\${i}].sku is required\`);
    }
    if (item.qty < 1 || item.qty > 99) {
      errors.push(\`items[\${i}].qty must be a whole number from 1 to 99\`);
    }
    if (item.price < 0) {
      errors.push(\`items[\${i}].price must be a number, 0 or more\`);
    }
  });
  if (order.coupon && !/^[A-Z0-9]{4,10}$/.test(order.coupon)) {
    errors.push("coupon must be 4 to 10 capital letters or digits");
  }
  return errors;
}
`,
  visibleTests: [
    { args: [VALID], expected: [] },
    {
      args: [{ id: "", email: "ana.example.com", items: [{ sku: "TEA-1", qty: 0, price: 3.5 }] }],
      expected: [
        "id is required",
        "email must look like name@example.com",
        "items[0].qty must be a whole number from 1 to 99",
      ],
    },
    { args: [null], expected: ["order must be an object"] },
  ],
  hiddenTests: [
    {
      args: [[VALID]],
      expected: ["order must be an object"],
      label: "an array is not an order",
    },
    {
      args: [{ id: "   ", email: "ana@example.com" }],
      expected: ["id is required", "items must be a non-empty list"],
      label: "an id of spaces and no items",
    },
    {
      args: [
        {
          id: "B-7",
          email: "bo@shop.example",
          items: [
            { sku: "PEN", qty: "2", price: 1 },
            { sku: "INK", qty: 1.5, price: "3" },
            { sku: "PAD", qty: 100, price: -1 },
          ],
        },
      ],
      expected: [
        "items[0].qty must be a whole number from 1 to 99",
        "items[1].qty must be a whole number from 1 to 99",
        "items[1].price must be a number, 0 or more",
        "items[2].qty must be a whole number from 1 to 99",
        "items[2].price must be a number, 0 or more",
      ],
      label: "numbers in text, fractions and out-of-range values",
    },
    {
      args: [
        {
          id: "C-3",
          email: "cy@example.com",
          items: [
            { sku: "CUP", qty: 1, price: 4 },
            "SAUCER",
            { qty: 1, price: 2 },
            { sku: "CUP", qty: 2, price: 4 },
          ],
        },
      ],
      expected: [
        "items[1] must be an object",
        "items[2].sku is required",
        "items[3].sku repeats items[0]",
      ],
      label: "an item that is not an object, a missing sku and a repeat",
    },
    {
      args: [{ id: "D-9", email: 42, items: "TEA-1", coupon: "spring" }],
      expected: [
        "email must look like name@example.com",
        "items must be a non-empty list",
        "coupon must be 4 to 10 capital letters or digits",
      ],
      label: "wrong types everywhere",
    },
    {
      args: [
        {
          id: "E-2",
          email: "eve @example.com",
          items: [{ sku: "KEY", qty: 3, price: 0 }],
          coupon: "",
        },
      ],
      expected: [
        "email must look like name@example.com",
        "coupon must be 4 to 10 capital letters or digits",
      ],
      label: "a space in the email, a free item and an empty coupon",
    },
  ],
  solution: `function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const EMAIL = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
const COUPON = /^[A-Z0-9]{4,10}$/;

function validateItems(items, errors) {
  const firstIndexOf = new Map();
  items.forEach((item, i) => {
    const where = \`items[\${i}]\`;
    if (!isPlainObject(item)) {
      errors.push(\`\${where} must be an object\`);
      return;
    }
    if (typeof item.sku !== "string" || item.sku === "") {
      errors.push(\`\${where}.sku is required\`);
    } else if (firstIndexOf.has(item.sku)) {
      errors.push(\`\${where}.sku repeats items[\${firstIndexOf.get(item.sku)}]\`);
    } else {
      firstIndexOf.set(item.sku, i);
    }
    if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) {
      errors.push(\`\${where}.qty must be a whole number from 1 to 99\`);
    }
    if (!Number.isFinite(item.price) || item.price < 0) {
      errors.push(\`\${where}.price must be a number, 0 or more\`);
    }
  });
}

function validateOrder(order) {
  if (!isPlainObject(order)) {
    return ["order must be an object"];
  }
  const errors = [];
  if (typeof order.id !== "string" || order.id.trim() === "") {
    errors.push("id is required");
  }
  if (typeof order.email !== "string" || !EMAIL.test(order.email)) {
    errors.push("email must look like name@example.com");
  }
  if (!Array.isArray(order.items) || order.items.length === 0) {
    errors.push("items must be a non-empty list");
  } else {
    validateItems(order.items, errors);
  }
  if (order.coupon !== undefined && (typeof order.coupon !== "string" || !COUPON.test(order.coupon))) {
    errors.push("coupon must be 4 to 10 capital letters or digits");
  }
  return errors;
}
`,
  explanation: `Validation code runs on data you do not control, so every check has to work on **any** value, not just the expected type. The starter broke that rule in several ways:

| Starter check | Problem | Safer check |
| --- | --- | --- |
| \`order.id\` on \`null\` | TypeError: you cannot read a property of \`null\` | check the order is a plain object first, and stop if not |
| \`!order.id\` | \`"   "\` is truthy, so an id of spaces passed | \`typeof id === "string" && id.trim() !== ""\` |
| \`order.email.includes("@")\` | throws when \`email\` is a number; \`"eve @x"\` passes | \`typeof\` check, then a pattern |
| \`item.qty < 1\` | \`"2" < 1\` converts the text, so \`"2"\` passed; \`1.5\` passed | \`Number.isInteger(qty)\` first |
| \`item.price < 0\` | \`"3"\` and \`NaN\` passed: \`NaN < 0\` is \`false\` | \`Number.isFinite(price)\` first |
| \`order.coupon && ...\` | \`""\` is falsy, so an empty coupon was never checked | \`coupon !== undefined\` |

Two more ideas make this kind of code reliable:

- **Guard first.** \`isPlainObject\` (\`typeof\` is \`"object"\`, not \`null\`, not an array) runs before any property is read. One early return makes the rest of the function safe.
- **Check the type, then the value.** \`Number.isInteger\` and \`Number.isFinite\` are \`false\` for text, \`NaN\` and \`Infinity\`, so the range checks after them only ever see real numbers.

The repeat check stores the first index of every sku in a Map, so it can name the earlier item in one lookup. Collecting **all** errors, instead of stopping at the first, lets the sender fix everything in one go.`,
  alternative: {
    code: `const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value) => typeof value === "string" && value.trim() !== "";

function itemErrors(item, i, items) {
  const where = \`items[\${i}]\`;
  if (!isRecord(item)) return [\`\${where} must be an object\`];
  const errors = [];
  if (typeof item.sku !== "string" || item.sku === "") {
    errors.push(\`\${where}.sku is required\`);
  } else {
    const earlier = items.slice(0, i).findIndex((other) => isRecord(other) && other.sku === item.sku);
    if (earlier !== -1) errors.push(\`\${where}.sku repeats items[\${earlier}]\`);
  }
  const { qty, price } = item;
  if (!(Number.isInteger(qty) && qty >= 1 && qty <= 99)) {
    errors.push(\`\${where}.qty must be a whole number from 1 to 99\`);
  }
  if (!(Number.isFinite(price) && price >= 0)) {
    errors.push(\`\${where}.price must be a number, 0 or more\`);
  }
  return errors;
}

function validateOrder(order) {
  if (!isRecord(order)) return ["order must be an object"];
  const { id, email, items, coupon } = order;
  const errors = [];
  if (!isText(id)) errors.push("id is required");
  if (!(typeof email === "string" && /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))) {
    errors.push("email must look like name@example.com");
  }
  if (Array.isArray(items) && items.length > 0) {
    errors.push(...items.flatMap((item, i) => itemErrors(item, i, items)));
  } else {
    errors.push("items must be a non-empty list");
  }
  if (coupon !== undefined && !(typeof coupon === "string" && /^[A-Z0-9]{4,10}$/.test(coupon))) {
    errors.push("coupon must be 4 to 10 capital letters or digits");
  }
  return errors;
}
`,
    note: "Each item's checks live in their own function that returns a list, and flatMap joins the lists in order. The repeat check looks back with findIndex instead of a Map: simpler, but it scans the earlier items for every item.",
  },
});
