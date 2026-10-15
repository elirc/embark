import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const JAR_SCAFFOLD = [
  "const jar = new TipJar();",
  "jar.add(5);",
  "jar.add(-3);",
  "const visible = Object.keys(jar);",
  "jar.amount = 999;",
  "console.log(jar.total);",
];

const privateJar = (field: string, store: string, read: string) =>
  js(
    "class TipJar {",
    ...field.split("\n"),
    "  add(coins) {",
    "    if (coins > 0) {",
    `      ${store} += coins;`,
    "    }",
    "  }",
    "  get total() {",
    `    return ${read};`,
    "  }",
    "}",
    "",
    ...JAR_SCAFFOLD,
  );

const PRIVATE_FIELD = "  #amount = 0;";
const PUBLIC_FIELD = "  constructor() {\n    this.amount = 0;\n  }";

const peek = (expr: string) =>
  js(
    "class TipJar {",
    "  #amount = 0;",
    "  add(coins) {",
    "    if (coins > 0) {",
    "      this.#amount += coins;",
    "    }",
    "  }",
    "  get total() {",
    "    return this.#amount;",
    "  }",
    "}",
    "",
    "const jar = new TipJar();",
    "jar.add(4);",
    "jar.add(3);",
    `console.log(\`Coins: \${${expr}}\`);`,
  );

const TEMPERATURE_HEAD = [
  'import { render } from "hoist/card";',
  "",
  "class Temperature {",
  "  constructor(celsius) {",
  "    this.celsius = celsius;",
  "  }",
  "  get fahrenheit() {",
  "    return (this.celsius * 9) / 5 + 32;",
  "  }",
];

const TEMPERATURE_TAIL = [
  "}",
  "",
  "const oven = Temperature.fromF(392);",
  'render({ title: "Oven", celsius: oven.celsius, fahrenheit: oven.fahrenheit });',
];

const fromF = (keyword: string) => [
  "  // Add static fromF(f) here.",
  `  ${keyword}fromF(f) {`,
  "    return new Temperature(((f - 32) * 5) / 9);",
  "  }",
];

const stickers = (kw: string, owner: string) =>
  js(
    "class Sticker {",
    `  ${kw} made = 0;`,
    "  constructor(label) {",
    "    this.label = label;",
    `    ${owner}.made += 1;`,
    "  }",
    "}",
    "",
    'new Sticker("star");',
    'new Sticker("moon");',
    'new Sticker("sun");',
    "const total = Sticker.made;",
    "console.log(`${total} stickers made`);",
  );

/** Lines of the seat-counter order puzzle; the last one is a distractor. */
const SEAT_LINES = [
  "class Seat {",
  "  static booked = 0;",
  "  constructor(code) {",
  "    Seat.booked += 1;",
  "    this.code = code;",
  "  } // end constructor",
  "  static summary() {",
  "    return `${Seat.booked} seats booked`;",
  "  } // end summary",
  "} // end class",
  'new Seat("A1");',
  'new Seat("A2");',
  "console.log(Seat.summary());",
  "    this.booked += 1;",
];

/** Every working arrangement: the three class members in any order, the two body lines of the
 * constructor in either order, and the two seats in either order. */
const seatOrders = (): number[][] => {
  const permutations = <T>(items: T[]): T[][] =>
    items.length <= 1
      ? [items]
      : items.flatMap((item, i) =>
          permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [
            item,
            ...rest,
          ]),
        );
  const orders: number[][] = [];
  for (const ctorBody of [
    [3, 4],
    [4, 3],
  ]) {
    const members = [[1], [2, ...ctorBody, 5], [6, 7, 8]];
    for (const body of permutations(members)) {
      for (const seats of [
        [10, 11],
        [11, 10],
      ]) {
        orders.push([0, ...body.flat(), 9, ...seats, 12]);
      }
    }
  }
  return orders;
};

const ROBOTS = js(
  "class Robot {",
  "  static built = 0;",
  "  constructor(name) {",
  "    this.name = name;",
  "    Robot.built += 1;",
  "  }",
  "  static describe() {",
  "    return `${Robot.built} robots`;",
  "  }",
  "}",
  "",
  'const ari = new Robot("Ari");',
  'const bo = new Robot("Bo");',
  "console.log(Robot.describe());",
  "console.log(ari.built);",
  "console.log(bo.name);",
  "console.log(ari.describe());",
);

export default defineLesson({
  slug: "private-and-static",
  track: "objects-and-classes",
  title: "Private fields and statics",
  summary:
    "Hide an object's data behind # so only its own class can change it, and give the class itself methods and fields with static, including factory methods and counters.",
  minutes: 25,
  access: "pro",
  concepts: [
    "classes",
    "private-fields",
    "private-methods",
    "static-methods",
    "static-fields",
    "factory-methods",
  ],
  glossary: ["private-field", "static-method", "factory-method", "array-from"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-private-fields.mdx"),
      example: {
        files: {
          "main.js": js(
            "class TipJar {",
            "  #amount = 0;",
            "",
            "  add(coins) {",
            "    if (this.#isValid(coins)) {",
            "      this.#amount += coins;",
            "    }",
            "  }",
            "",
            "  #isValid(coins) {",
            "    return coins > 0;",
            "  }",
            "",
            "  get total() {",
            "    return this.#amount;",
            "  }",
            "}",
            "",
            "const jar = new TipJar();",
            "jar.add(5);",
            "jar.add(-3);",
            "jar.add(2);",
            "jar.amount = 999; // a new public property, not #amount",
            "console.log(jar.total);",
            "console.log(Object.keys(jar));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "private-jar",
        type: "code",
        prompt:
          "Outside code sets `jar.amount = 999`, and the jar believes it, although `add` only accepted 5 coins. Change `TipJar` so the amount lives in a private field `#amount`, starting at 0, and every method uses it. The jar should then print `5`. Leave the lines at the bottom as they are.",
        mode: "console",
        starter: { "main.js": privateJar(PUBLIC_FIELD, "this.amount", "this.amount") },
        solution: { "main.js": privateJar(PRIVATE_FIELD, "this.#amount", "this.#amount") },
        wrongExample: { "main.js": privateJar(PRIVATE_FIELD, "this.amount", "this.#amount") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "5",
            message:
              "After the outside line tries to change it, the jar should still report only the coins that add accepted.",
          },
          {
            type: "value",
            name: "visible",
            expected: [],
            message:
              "Before the outside line runs, the jar should have no public properties at all for other code to change.",
          },
        ],
        hints: [
          "Every `this.amount` in the class has to become the private version.",
          "Declare `#amount = 0;` at the top of the class body; then the constructor is not needed. Inside the methods, write `this.#amount`. See the section on private fields and [private field](/reference/private-field).",
          "class TipJar {\n  _______ = 0;\n  add(coins) {\n    if (coins > 0) {\n      this._______ += coins;\n    }\n  }\n  get total() {\n    return this._______;\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "peek-inside",
        type: "fix",
        prompt:
          "This program should print `Coins: 7`, but it does not even start: `SyntaxError: Private field '#amount' must be declared in an enclosing class`. Fix the last line so it reads the amount the way the class allows.",
        mode: "console",
        starter: { "main.js": peek("jar.#amount") },
        solution: { "main.js": peek("jar.total") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Coins: 7",
            message: "The console should show how many coins are in the jar.",
          },
        ],
        hints: [
          "Which line of the program is outside the class? What does the class offer for reading the amount?",
          "`#amount` can only be used in code written inside the class. The class offers a public getter, which you read like a property, without brackets. See the section on private fields and [private field](/reference/private-field).",
          "console.log(`Coins: ${jar._____}`);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-statics.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { render } from "hoist/card";',
            "",
            "class Temperature {",
            "  static made = 0;",
            "",
            "  constructor(celsius) {",
            "    this.celsius = celsius;",
            "    Temperature.made += 1;",
            "  }",
            "",
            "  static fromF(f) {",
            "    return new Temperature(((f - 32) * 5) / 9);",
            "  }",
            "",
            "  get fahrenheit() {",
            "    return (this.celsius * 9) / 5 + 32;",
            "  }",
            "}",
            "",
            "const boiling = Temperature.fromF(212);",
            "const room = new Temperature(20);",
            'render({ title: "Boiling water", celsius: boiling.celsius, fahrenheit: boiling.fahrenheit });',
            'render({ title: "Room", celsius: room.celsius, fahrenheit: room.fahrenheit });',
            "console.log(`${Temperature.made} temperatures made`);",
          ),
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "from-fahrenheit",
        type: "code",
        prompt:
          "Add a static factory method `fromF(f)` to `Temperature`. It takes degrees Fahrenheit, converts them to Celsius with `(f - 32) * 5 / 9`, and returns a new `Temperature`. The card at the bottom should then show an oven at 200 degrees Celsius.",
        mode: "canvas",
        starter: {
          "main.js": js(...TEMPERATURE_HEAD, "  // Add static fromF(f) here.", ...TEMPERATURE_TAIL),
        },
        solution: { "main.js": js(...TEMPERATURE_HEAD, ...fromF("static "), ...TEMPERATURE_TAIL) },
        wrongExample: { "main.js": js(...TEMPERATURE_HEAD, ...fromF(""), ...TEMPERATURE_TAIL) },
        checks: [
          {
            type: "call",
            fn: "Temperature.fromF",
            args: [212],
            expected: { celsius: 100 },
            tolerance: 1e-9,
            message:
              "Calling fromF on the class itself should give back a Temperature in Celsius: 212 °F is 100 °C.",
          },
          {
            type: "call",
            fn: "Temperature.fromF",
            args: [-40],
            expected: { celsius: -40 },
            tolerance: 1e-9,
            message: "fromF should convert any Fahrenheit value, including negative ones.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "Oven", celsius: 200, fahrenheit: 392 }],
            message: "The card should show the oven's temperature in both scales.",
          },
        ],
        hints: [
          "The method belongs to the class, not to one temperature, so it needs the word that marks that.",
          "A factory method works out the value the constructor needs, then returns `new Temperature(...)` with it. See the section on statics and [factory method](/reference/factory-method).",
          "  ______ fromF(f) {\n    return ___ Temperature(((f - 32) * 5) / 9);\n  }",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-stickers",
        type: "blanks",
        prompt:
          "Every sticker should be counted in one number shared by the whole class. Fill in the blanks so the class keeps that count and the program prints `3 stickers made`.",
        mode: "console",
        starter: { "main.js": stickers("{{kw}}", "{{owner}}") },
        solution: { "main.js": stickers("static", "Sticker") },
        blanks: [
          { id: "kw", answer: "static" },
          { id: "owner", answer: "Sticker" },
        ],
        wrongExample: { "main.js": stickers("static", "this") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "3 stickers made",
            message: "The console should show how many stickers were made.",
          },
          {
            type: "value",
            name: "total",
            expected: 3,
            message: "The class's count should go up by one for every new sticker.",
          },
        ],
        hints: [
          "The count belongs to the class, so both blanks are about the class rather than one sticker.",
          "A static field is declared with `static` and lives on the class. Inside the constructor, `this` is the new sticker, which has no count of its own, so reach the field through the class name. See the section on statics and [static method](/reference/static-method).",
          "  ______ made = 0;\n  ...\n    _______.made += 1;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "seat-counter",
        type: "order",
        prompt:
          "Arrange the lines into a `Seat` class that counts every seat booked, then book two seats and print `2 seats booked`. Indent each line to show which block it belongs to. One line is not needed.",
        mode: "console",
        lines: SEAT_LINES,
        accepted: seatOrders(),
        checkIndent: true,
        wrongOrder: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 10, 11],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "2 seats booked",
            message: "The program should print the summary after both seats are booked.",
          },
        ],
        hints: [
          "Start with the class line and the static field. The constructor and the static method are the two blocks inside the class.",
          "The count lives on the class, so the constructor adds to `Seat.booked`, not `this.booked`. The summary can only report 2 if both seats exist before it is called. See the section on statics and [static method](/reference/static-method).",
          'class Seat {\n  static booked = 0;\n  constructor(code) {\n    ____.booked += 1;\n    this.code = code;\n  } // end constructor\n  static _______() {\n    return `${Seat.booked} seats booked`;\n  } // end summary\n} // end class\nnew Seat("A1");\nnew Seat("A2");\nconsole.log(Seat.summary());',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "static-or-instance",
        type: "predict",
        prompt:
          "Statics live on the class, not on the objects. Read the program and type the four lines it prints, including the error line it stops with. Then run it to check.",
        mode: "console",
        starter: { "main.js": ROBOTS },
        solution: { "main.js": ROBOTS },
        answer: "2 robots\nundefined\nBo\nTypeError: ari.describe is not a function",
        wrongAnswer: "2 robots\n2\nBo\n2 robots",
        hints: [
          "For each line, ask: is this name on the class (`static`) or on each robot?",
          "`built` and `describe` are static, so only `Robot.built` and `Robot.describe()` find them. A robot object has its own `name` but no `built`, and calling a missing method throws a TypeError. See the section on statics and [static method](/reference/static-method).",
          "_ robots\n_________\n__\nTypeError: ari.________ is not a function",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "private-and-static-where-private",
      prompt: "Where can `this.#secret` be used?",
      options: [
        {
          id: "a",
          text: "Only in code written inside the class that declares `#secret`",
          explanation: "Right. Private fields are visible only inside their own class body.",
        },
        {
          id: "b",
          text: "Anywhere, as long as you spell it with the `#`",
          explanation:
            "No. Outside the class, obj.#secret is a SyntaxError and the program does not start.",
        },
        {
          id: "c",
          text: "In any subclass that extends the class",
          explanation:
            "No. Not even subclasses can reach a parent's private fields; they use its public methods.",
        },
        {
          id: "d",
          text: "Only in the constructor",
          explanation: "No. Every method and getter in the class can use it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "private-and-static-outside-write",
      prompt:
        "A class stores its amount in `#amount`. Outside code runs `jar.amount = 50;`. What happens?",
      options: [
        {
          id: "a",
          text: "A new public property `amount` is created; `#amount` does not change",
          explanation:
            "Right. amount and #amount are different names. The private field is untouched.",
        },
        {
          id: "b",
          text: "`#amount` becomes 50",
          explanation:
            "No. Without the # it is a different property, so the private field is safe.",
        },
        {
          id: "c",
          text: "A SyntaxError",
          explanation: "No. Only writing jar.#amount outside the class is a syntax error.",
        },
        {
          id: "d",
          text: "A TypeError, because the object is locked",
          explanation:
            "No. Private fields do not lock the object; new public properties can still be added.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "private-and-static-read-static",
      prompt: "A class `Counter` declares `static total = 0;`. How do you read it?",
      options: [
        {
          id: "a",
          text: "`Counter.total`",
          explanation: "Right. A static field lives on the class itself.",
        },
        {
          id: "b",
          text: "`new Counter().total`",
          explanation: "No. Objects made from the class have no total; that gives undefined.",
        },
        {
          id: "c",
          text: "`Counter.#total`",
          explanation: "No. The # is only for private names, and total is public.",
        },
        {
          id: "d",
          text: "`static.total`",
          explanation:
            "No. static is a keyword in the class body, not an object you can read from.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "private-and-static-factory",
      prompt: "What is a factory method such as `Temperature.fromF(212)`?",
      options: [
        {
          id: "a",
          text: "A static method that builds and returns a new object of the class",
          explanation:
            "Right. It works out what the constructor needs and returns new Temperature(...).",
        },
        {
          id: "b",
          text: "A second constructor that every class must have",
          explanation: "No. A class has one constructor; factories are optional extra ways in.",
        },
        {
          id: "c",
          text: "A method you call on an existing temperature",
          explanation: "No. It is static, so you call it on the class, not on an object.",
        },
        {
          id: "d",
          text: "A private method",
          explanation: "No. Its name has no #, and outside code is meant to call it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "private-and-static-when-static",
      prompt: "Which job is the best fit for a static member?",
      options: [
        {
          id: "a",
          text: "Counting how many objects of the class have been made",
          explanation: "Right. The count belongs to the class as a whole, not to any one object.",
        },
        {
          id: "b",
          text: "Storing one player's score",
          explanation: "No. Each player has their own score, so it is an ordinary field.",
        },
        {
          id: "c",
          text: "Reading one ticket's price",
          explanation: "No. That is about one particular ticket: an ordinary getter or method.",
        },
        {
          id: "d",
          text: "Hiding a value from outside code",
          explanation:
            "No. Hiding is what # private fields are for; static does not hide anything.",
        },
      ],
      correct: ["a"],
    },
  ],
});
