import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const ORDER = [
  "const order = {",
  "  id: 7,",
  '  customer: { name: "Ines", address: { city: "Porto", zip: "4000" } },',
  "  items: [",
  '    { product: "tea", qty: 2, price: 4.5 },',
  '    { product: "mug", qty: 1, price: 9 },',
  "  ],",
  "};",
];

const cart = (list: string, field: string) =>
  js(
    "const cart = {",
    '  owner: "Sam",',
    "  items: [",
    '    { product: "tea", qty: 2, price: 4.5 },',
    '    { product: "mug", qty: 1, price: 9 },',
    '    { product: "spoon", qty: 3, price: 1 },',
    "  ],",
    "};",
    "let total = 0;",
    `for (const item of cart.${list}) {`,
    `  total = total + item.${field} * item.price;`,
    "}",
    "console.log(`${cart.owner} pays ${total}`);",
  );

const SHARED = js(
  "const a = { score: 1 };",
  "const b = a;",
  "const c = { score: 1 };",
  "b.score = 5;",
  "console.log(a.score);",
  "console.log(c.score);",
  "console.log(a === b);",
  "console.log(a === c);",
);

const rename = (copyLine: string) =>
  js(
    "function rename(profile, handle) {",
    `  const updated = ${copyLine};`,
    "  updated.handle = handle;",
    "  return updated;",
    "}",
    "",
    'const before = { handle: "sky_fox", followers: 12 };',
    'const after = rename(before, "sea_fox");',
    "console.log(before.handle, after.handle);",
  );

const GUESTS = [
  'import { render } from "hoist/card";',
  "",
  "const guests = [",
  '  { name: "Ada", seat: { table: 2, chair: "B" }, meal: "fish" },',
  '  { name: "Bo", seat: { table: 5, chair: "A" }, meal: "pasta" },',
  '  { name: "Cy", seat: { table: 5, chair: "C" }, meal: "salad" },',
  "];",
  "",
  "// Write cardFor(guest) here.",
];

const cardFor = (table: string) => [
  "function cardFor(guest) {",
  "  return {",
  "    title: guest.name,",
  `    table: ${table},`,
  "    meal: guest.meal,",
  "  };",
  "}",
];

export default defineLesson({
  slug: "nested-data",
  track: "arrays-and-objects",
  title: "Nested data and references",
  summary:
    "Reach into objects inside objects and arrays of objects, see why two variables can share one object, and copy objects so changes stay where you want them.",
  minutes: 30,
  access: "pro",
  concepts: ["objects", "nested-data", "arrays-of-objects", "references", "mutation", "copying"],
  glossary: ["nested-data", "reference", "mutation", "deep-copy"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-data-inside-data.mdx"),
      example: {
        files: {
          "main.js": js(
            ...ORDER,
            "console.log(order.customer.address.city);",
            "console.log(order.items[1].product);",
            "console.log(order.items.length);",
            "",
            "let total = 0;",
            "for (const item of order.items) {",
            "  total = total + item.qty * item.price;",
            "}",
            "console.log(total);",
            "console.log(order.items.map((item) => item.product));",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ship-label",
        type: "code",
        prompt:
          "Write a function `shipLabel(order)`. It takes an order shaped like the one in the file and returns the customer's name and city, joined by a comma and a space. For this order that is `Ines, Porto`. Read both values from inside `order.customer`.",
        mode: "console",
        starter: {
          "main.js": js(
            ...ORDER,
            "",
            "// Write shipLabel(order) here.",
            "",
            "",
            "console.log(shipLabel(order));",
          ),
        },
        solution: {
          "main.js": js(
            ...ORDER,
            "",
            "// Write shipLabel(order) here.",
            "function shipLabel(order) {",
            "  return `${order.customer.name}, ${order.customer.address.city}`;",
            "}",
            "",
            "console.log(shipLabel(order));",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...ORDER,
            "",
            "function shipLabel(order) {",
            "  return `${order.customer.name}, ${order.customer.city}`;",
            "}",
            "",
            "console.log(shipLabel(order));",
          ),
        },
        checks: [
          {
            type: "call",
            fn: "shipLabel",
            args: [
              {
                id: 7,
                customer: { name: "Ines", address: { city: "Porto", zip: "4000" } },
                items: [],
              },
            ],
            expected: "Ines, Porto",
            message:
              "shipLabel should give back the customer's name, a comma and a space, then the city.",
          },
          {
            type: "call",
            fn: "shipLabel",
            args: [
              {
                id: 8,
                customer: { name: "Tomas", address: { city: "Lyon", zip: "69001" } },
                items: [{ product: "jam", qty: 1, price: 3 }],
              },
            ],
            expected: "Tomas, Lyon",
            message: "shipLabel should read the name and city from whatever order it is given.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Ines, Porto",
            message: "The console should show the label for the order in the file.",
          },
        ],
        hints: [
          "The name is one level inside `order`, in `customer`. The city is two levels further in. Which object holds it?",
          "Chain one dot per level: `order.customer` is the customer object, and `.address` is the object inside that. A template literal joins the two values. See the section on data inside data and [nested data](/reference/nested-data).",
          "function shipLabel(order) {\n  return `${order.customer.____}, ${order.customer._______.____}`;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "cart-total",
        type: "blanks",
        prompt:
          "The cart holds an array of items, and each item is an object. Fill in the two blanks so the loop goes through the cart's items and adds up quantity times price. The program should print `Sam pays 21`.",
        mode: "console",
        starter: { "main.js": cart("{{list}}", "{{field}}") },
        solution: { "main.js": cart("items", "qty") },
        blanks: [
          { id: "list", answer: "items" },
          { id: "field", answer: "qty" },
        ],
        wrongExample: { "main.js": cart("items", "price") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Sam pays 21",
            message: "The console should show the owner and the cost of everything in the cart.",
          },
          {
            type: "value",
            name: "total",
            expected: 21,
            message: "total should be the sum of quantity times price for every item.",
          },
        ],
        hints: [
          "Look at the keys in the cart object, then at the keys in each item object.",
          "`cart.items` is the array, so the loop gets one item object at a time. Each item has `product`, `qty` and `price`. See the section on data inside data and [nested data](/reference/nested-data).",
          "for (const item of cart._____) {\n  total = total + item.___ * item.price;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-references.mdx"),
      example: {
        files: {
          "main.js": js(
            'const original = { title: "Coast walk", stops: 3 };',
            "const same = original;",
            "same.stops = 4;",
            "console.log(original.stops);",
            "console.log(same === original);",
            "",
            "const copy = structuredClone(original);",
            "copy.stops = 10;",
            "console.log(original.stops);",
            "console.log(copy === original);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "shared-score",
        type: "predict",
        prompt:
          "Three variables, but how many objects? Read the program and type the four lines it prints. Then run it, and press Visualize to see the arrows in the memory view.",
        mode: "console",
        starter: { "main.js": SHARED },
        solution: { "main.js": SHARED },
        answer: "5\n1\ntrue\nfalse",
        wrongAnswer: "1\n1\ntrue\ntrue",
        hints: [
          "Count the curly-bracket object literals. That is how many objects exist.",
          "`const b = a;` copies the reference, so `a` and `b` point at one object. `c` is a separate object that only looks the same, and `===` compares which object, not the contents. See the section on references and [reference](/reference/reference).",
          "_\n1\n____\n_____",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-objects-in-functions.mdx"),
      example: {
        files: {
          "main.js": js(
            "function addStamp(card) {",
            "  card.stamps = card.stamps + 1;",
            "}",
            'const myCard = { owner: "Lu", stamps: 4 };',
            "addStamp(myCard);",
            "console.log(myCard.stamps);",
            "",
            "function withStamp(card) {",
            "  const updated = structuredClone(card);",
            "  updated.stamps = updated.stamps + 1;",
            "  return updated;",
            "}",
            'const before = { owner: "Lu", stamps: 4 };',
            "const after = withStamp(before);",
            "console.log(before.stamps, after.stamps);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "rename-profile",
        type: "fix",
        prompt:
          "`rename` should return a renamed copy of a profile and leave the original as it was. The program should print `sky_fox sea_fox`, but it prints `sea_fox sea_fox`: the original changed too. Fix the line that is meant to make the copy.",
        mode: "console",
        starter: { "main.js": rename("profile") },
        solution: { "main.js": rename("structuredClone(profile)") },
        wrongExample: { "main.js": rename("{ handle: profile.handle }") },
        checks: [
          {
            type: "value",
            name: "before.handle",
            expected: "sky_fox",
            message: "The original profile should keep its old handle after rename runs.",
          },
          {
            type: "value",
            name: "after.handle",
            expected: "sea_fox",
            message: "The profile that rename gives back should have the new handle.",
          },
          {
            type: "value",
            name: "after.followers",
            expected: 12,
            message: "The renamed profile should keep every other property of the original.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "sky_fox sea_fox",
            message: "The console should show the old handle, then the new one.",
          },
        ],
        hints: [
          "How many objects exist while `rename` runs? Count the arrows, not the names.",
          "`const updated = profile;` copies the reference, so `updated` and `profile` are one object. A deep copy makes a second object you can change freely. See the section on objects in functions and [deep copy](/reference/deep-copy).",
          "const updated = _______________(profile);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "guest-card",
        type: "code",
        prompt:
          "Each guest is an object with another object, `seat`, inside it. Write a function `cardFor(guest)` that returns a new, flat object with three properties: `title` (the guest's name), `table` (the table number from inside `seat`) and `meal`. The last line shows Bo's card.",
        mode: "canvas",
        starter: {
          "main.js": js(...GUESTS, "", "", "render(cardFor(guests[1]));"),
        },
        solution: {
          "main.js": js(
            ...GUESTS,
            ...cardFor("guest.seat.table"),
            "",
            "render(cardFor(guests[1]));",
          ),
        },
        wrongExample: {
          "main.js": js(...GUESTS, ...cardFor("guest.table"), "", "render(cardFor(guests[1]));"),
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "Bo", meal: "pasta" }],
            message: "The card should have Bo's name as its heading and show his meal.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ table: 5 }],
            message: "The card should show Bo's table number, read from inside his seat.",
          },
          {
            type: "call",
            fn: "cardFor",
            args: [{ name: "Ada", seat: { table: 2, chair: "B" }, meal: "fish" }],
            expected: { title: "Ada", table: 2, meal: "fish" },
            message:
              "cardFor should give back an object with exactly title, table and meal for any guest.",
          },
        ],
        hints: [
          "Return an object literal with three keys. Two values sit right on `guest`; one is a level deeper.",
          "The table number is in `guest.seat`, so read it with two dots. The heading of a card comes from the `title` key, so copy the name into `title`. See the section on data inside data and [nested data](/reference/nested-data).",
          "function cardFor(guest) {\n  return {\n    title: guest.____,\n    table: guest.____._____,\n    meal: guest.____,\n  };\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "nested-data-shared-object",
      prompt: "After `const a = { n: 1 }; const b = a; b.n = 2;`, what is `a.n`?",
      options: [
        {
          id: "a",
          text: "`2`",
          explanation:
            "Right. a and b are two references to one object, so the change shows through both.",
        },
        {
          id: "b",
          text: "`1`",
          explanation:
            "No. const b = a copies the reference, not the object, so there is no separate copy.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. a still points at the object, which now holds n: 2.",
        },
        {
          id: "d",
          text: "A TypeError, because a is a const",
          explanation:
            "No. const stops reassigning the variable, not changing the object's properties.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "nested-data-equal-objects",
      prompt: "What does `{ x: 1 } === { x: 1 }` give?",
      options: [
        {
          id: "a",
          text: "`false`",
          explanation:
            "Right. These are two separate objects. === asks whether both sides are the same object.",
        },
        {
          id: "b",
          text: "`true`",
          explanation:
            "No. They look alike, but === on objects compares which object, not the contents.",
        },
        {
          id: "c",
          text: "A SyntaxError",
          explanation: "No. Comparing two objects is allowed; it just compares references.",
        },
        {
          id: "d",
          text: "`1`",
          explanation: "No. A comparison always gives true or false.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "nested-data-read-path",
      prompt: "In `data.rooms[0].size`, what is `data.rooms[0]`?",
      options: [
        {
          id: "a",
          text: "The first item of the `rooms` array",
          explanation:
            "Right. data.rooms is the array, and [0] picks its first item, which has a size.",
        },
        {
          id: "b",
          text: "The `size` of the first room",
          explanation: "No. That is the whole expression, one step further on.",
        },
        {
          id: "c",
          text: "The number of rooms",
          explanation: "No. That would be data.rooms.length.",
        },
        {
          id: "d",
          text: "The `data` object",
          explanation: "No. Each step goes one level deeper; data is where the chain starts.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "nested-data-independent-copy",
      prompt: "Which line gives you an object you can change without changing `plan`?",
      options: [
        {
          id: "a",
          text: "`const mine = structuredClone(plan);`",
          explanation:
            "Right. structuredClone makes a new object, with new copies of everything inside it.",
        },
        {
          id: "b",
          text: "`const mine = plan;`",
          explanation: "No. That copies the reference, so mine and plan are the same object.",
        },
        {
          id: "c",
          text: "`let mine = plan;`",
          explanation: "No. let or const makes no difference: both copy the reference only.",
        },
        {
          id: "d",
          text: "`const mine = plan === plan;`",
          explanation: "No. That stores true, the result of a comparison.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "nested-data-function-mutates",
      prompt:
        "`function reset(game) { game.score = 0; }` is called as `reset(myGame);`. What happens to `myGame.score`?",
      options: [
        {
          id: "a",
          text: "It becomes 0",
          explanation: "Right. The parameter game is a reference to the same object as myGame.",
        },
        {
          id: "b",
          text: "It keeps its old value, because the function got a copy",
          explanation: "No. Functions receive a reference to the object, never an automatic copy.",
        },
        {
          id: "c",
          text: "The program stops with an error",
          explanation: "No. Changing a property of an object you were given is allowed.",
        },
        {
          id: "d",
          text: "It becomes undefined",
          explanation: "No. The function sets it to 0, and the change is visible outside.",
        },
      ],
      correct: ["a"],
    },
  ],
});
