import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const TRIP_HEAD = [
  "class Trip {",
  "  constructor(name, km, hours) {",
  "    this.name = name;",
  "    this.km = km;",
  "    this.hours = hours;",
  "  }",
];
const TRIP_TAIL = [
  "}",
  "",
  'const ride = new Trip("Coast ride", 60, 3);',
  "console.log(ride.speed);",
  "ride.hours = 4;",
  "console.log(ride.speed);",
];

const volume = (getName: string, setName: string) =>
  js(
    "class Volume {",
    "  constructor(level) {",
    "    this.level = level;",
    "  }",
    "  get level() {",
    `    return this.${getName};`,
    "  }",
    "  set level(value) {",
    "    // Keep the level between 0 and 10.",
    `    this.${setName} = Math.min(10, Math.max(0, value));`,
    "  }",
    "}",
    "",
    "const radio = new Volume(4);",
    "radio.level = 15;",
    "console.log(radio.level);",
    "radio.level = -2;",
    "console.log(radio.level);",
    "radio.level = 7;",
    "console.log(radio.level);",
  );

const BASKET = js(
  "class Basket {",
  "  prices = [];",
  "  get total() {",
  "    let sum = 0;",
  "    for (const price of this.prices) {",
  "      sum = sum + price;",
  "    }",
  "    return sum;",
  "  }",
  "  get count() {",
  "    return this.prices.length;",
  "  }",
  "}",
  "",
  "const basket = new Basket();",
  "basket.prices.push(3, 5);",
  "console.log(basket.count, basket.total);",
  "basket.prices.push(4);",
  "console.log(basket.count, basket.total);",
  "console.log(basket);",
);

const BADGE_HEAD = [
  'import { render } from "hoist/card";',
  "",
  "class Badge {",
  '  name = "";',
  '  role = "";',
  "  skills = [];",
  "  // Add setName, setRole and addSkill here.",
];
const BADGE_TAIL = [
  "}",
  "",
  "const badge = new Badge()",
  '  .setName("Rosa")',
  '  .setRole("Pilot")',
  '  .addSkill("maps")',
  '  .addSkill("radio");',
  "render(badge);",
];
const badge = (ret: string) =>
  js(
    ...BADGE_HEAD,
    "  setName(name) {",
    "    this.name = name;",
    ...(ret ? [`    ${ret}`] : []),
    "  }",
    "  setRole(role) {",
    "    this.role = role;",
    ...(ret ? [`    ${ret}`] : []),
    "  }",
    "  addSkill(skill) {",
    "    this.skills.push(skill);",
    ...(ret ? [`    ${ret}`] : []),
    "  }",
    ...BADGE_TAIL,
  );

const temperature = (kw: string, name: string) =>
  js(
    "class Temperature {",
    "  constructor(celsius) {",
    "    this.celsius = celsius;",
    "  }",
    `  ${kw}fahrenheit() {`,
    "    return (this.celsius * 9) / 5 + 32;",
    "  }",
    `  ${name}() {`,
    "    return `${this.celsius} degrees C`;",
    "  }",
    "}",
    "",
    "const today = new Temperature(25);",
    "console.log(today.fahrenheit);",
    "console.log(`Today: ${today}`);",
  );

export default defineLesson({
  slug: "methods-getters-setters",
  track: "objects-and-classes",
  title: "Methods, getters, setters",
  summary:
    "Work values out on demand with getters, check values on the way in with setters, chain methods by returning this, and control how objects turn into text and JSON.",
  minutes: 30,
  access: "pro",
  concepts: ["getters", "setters", "methods", "method-chaining", "to-string", "classes"],
  glossary: ["getter", "setter", "method-chaining", "range-error"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-getters.mdx"),
      example: {
        files: {
          "main.js": js(
            "class Room {",
            "  constructor(name, width, length) {",
            "    this.name = name;",
            "    this.width = width;",
            "    this.length = length;",
            "  }",
            "  get area() {",
            "    return this.width * this.length;",
            "  }",
            "  get label() {",
            "    return `${this.name}, ${this.area} square metres`;",
            "  }",
            "}",
            "",
            'const den = new Room("Den", 3, 4);',
            "console.log(den.area);",
            "den.width = 5;",
            "console.log(den.area);",
            "console.log(den.label);",
            "console.log(den);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "trip-speed",
        type: "code",
        prompt:
          "Add a getter `speed` to the `Trip` class that gives the average speed: `km` divided by `hours`. The lines at the bottom read it twice, before and after the trip gets slower, so the program should print `20` and then `15`.",
        mode: "console",
        starter: {
          "main.js": js(...TRIP_HEAD, "  // Add a getter called speed here.", ...TRIP_TAIL),
        },
        solution: {
          "main.js": js(
            ...TRIP_HEAD,
            "  // Add a getter called speed here.",
            "  get speed() {",
            "    return this.km / this.hours;",
            "  }",
            ...TRIP_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            "class Trip {",
            "  constructor(name, km, hours) {",
            "    this.name = name;",
            "    this.km = km;",
            "    this.hours = hours;",
            "    this.speed = km / hours;",
            "  }",
            ...TRIP_TAIL,
          ),
        },
        checks: [
          {
            type: "output",
            mode: "contains",
            expected: "20",
            message: "Read without brackets, ride.speed should give the trip's average speed.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "20\n15",
            message:
              "speed should be worked out each time it is read, so it follows the change to hours.",
          },
        ],
        hints: [
          "A value stored in the constructor never changes on its own. What runs each time the property is read?",
          "Write `get speed() { ... }` in the class body and return the result from `this.km` and `this.hours`. Read it as `ride.speed`, with no brackets. See the section on getters and [getter](/reference/getter).",
          "get _____() {\n  return this.__ / this._____;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-setters.mdx"),
      example: {
        files: {
          "main.js": js(
            "class Thermostat {",
            "  constructor(celsius) {",
            "    this.celsius = celsius;",
            "  }",
            "  get celsius() {",
            "    return this._celsius;",
            "  }",
            "  set celsius(value) {",
            "    if (value < 5 || value > 30) {",
            "      console.log(`Ignored ${value}: choose 5 to 30`);",
            "      return;",
            "    }",
            "    this._celsius = value;",
            "  }",
            "}",
            "",
            "const hall = new Thermostat(20);",
            "hall.celsius = 45;",
            "console.log(hall.celsius);",
            "hall.celsius = 22;",
            "console.log(hall.celsius);",
            "console.log(hall);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "volume-loop",
        type: "fix",
        prompt:
          "`Volume` should keep its level between 0 and 10, so the program prints `10`, `0` and `7`. Instead it stops with `RangeError: Maximum call stack size exceeded`. Fix the getter and the setter so they store the number in a property called `_level`.",
        mode: "console",
        starter: { "main.js": volume("level", "level") },
        solution: { "main.js": volume("_level", "_level") },
        wrongExample: { "main.js": volume("level", "_level") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "10\n0\n7",
            message: "The console should show the level after each change, kept between 0 and 10.",
          },
          {
            type: "value",
            name: "radio._level",
            expected: 7,
            message: "The setter should store the checked level in the radio's _level property.",
          },
        ],
        hints: [
          "Inside `set level`, what does assigning to `this.level` call?",
          "Assigning to `this.level` runs the `level` setter again, forever. Store the number under another name, and have the getter read that name. See the section on setters and [setter](/reference/setter).",
          "get level() {\n  return this.______;\n}\nset level(value) {\n  this.______ = Math.min(10, Math.max(0, value));\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "basket-getters",
        type: "predict",
        prompt:
          "The basket works out its count and total with getters. Type the three lines the program prints, writing the instance the way the console shows it. Then run it to check.",
        mode: "console",
        starter: { "main.js": BASKET },
        solution: { "main.js": BASKET },
        answer: "2 8\n3 12\nBasket { prices: [3, 5, 4] }",
        wrongAnswer: "2 8\n2 8\nBasket { prices: [3, 5, 4], total: 12, count: 3 }",
        hints: [
          "When does a getter run: once when the object is made, or every time it is read? And which properties does the console list?",
          "A getter runs again on every read, so it sees the new price. Getters live on the prototype, and the console shows only the instance's own properties, after the class name. See the section on getters and [getter](/reference/getter).",
          "2 8\n_ __\nBasket { prices: [_, _, _] }",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-chaining-and-tostring.mdx"),
      example: {
        files: {
          "main.js": js(
            "class Order {",
            "  items = [];",
            "  add(item) {",
            "    this.items.push(item);",
            "    return this;",
            "  }",
            "  toString() {",
            '    return `Order: ${this.items.join(", ")}`;',
            "  }",
            "  toJSON() {",
            "    return { items: this.items, count: this.items.length };",
            "  }",
            "}",
            "",
            'const order = new Order().add("tea").add("cake");',
            "console.log(`${order}`);",
            "console.log(JSON.stringify(order));",
            "console.log(order);",
            'console.log(`${{ items: ["tea"] }}`);',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "badge-chain",
        type: "code",
        prompt:
          "The badge is built with a chain of calls at the bottom of the file. Add three methods to `Badge`: `setName(name)` and `setRole(role)` store their argument in the property of the same name, and `addSkill(skill)` pushes the skill onto `skills`. Each one must give back the badge so that the next call in the chain works. Then the card shows Rosa's badge.",
        mode: "canvas",
        starter: { "main.js": js(...BADGE_HEAD, ...BADGE_TAIL) },
        solution: { "main.js": badge("return this;") },
        wrongExample: { "main.js": badge("") },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ name: "Rosa", role: "Pilot" }],
            message: "The card should show the name and role set by the chain.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ skills: ["maps", "radio"] }],
            message: "The card should list both skills, in the order they were added.",
          },
          {
            type: "call",
            fn: "badge.addSkill",
            args: ["knots"],
            expected: { name: "Rosa", role: "Pilot", skills: ["maps", "radio", "knots"] },
            message:
              "addSkill should add the skill and give back the badge itself, so another call can follow.",
          },
        ],
        hints: [
          "Each method changes one thing, then has to hand the object back for the next call.",
          "A method that ends with `return this;` gives back the object it was called on, so `.addSkill(...)` can run on the result. See the section on chaining and [method chaining](/reference/method-chaining).",
          "setName(name) {\n  this.____ = name;\n  return ____;\n}\naddSkill(skill) {\n  this.skills.____(skill);\n  return ____;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "temperature-text",
        type: "blanks",
        prompt:
          "Fill in the blanks so that `fahrenheit` is read like a property, without brackets, and the template literal shows the temperature as text. The program should print `77`, then `Today: 25 degrees C`.",
        mode: "console",
        starter: { "main.js": temperature("{{kw}} ", "{{name}}") },
        solution: { "main.js": temperature("get ", "toString") },
        blanks: [
          { id: "kw", answer: "get" },
          { id: "name", answer: "toString" },
        ],
        wrongExample: { "main.js": temperature("get ", "toText") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "77\nToday: 25 degrees C",
            message:
              "The console should show the temperature in Fahrenheit, then the day's text with the temperature in it.",
          },
        ],
        hints: [
          "One blank is a keyword that turns a method into something you read without brackets. The other is the name of the method JavaScript calls when an object becomes text.",
          "`get` makes a getter. A template literal calls the object's `toString()` method; without your own, you get `[object Object]`. See the sections on getters and on chaining and [getter](/reference/getter).",
          "___ fahrenheit() { ... }\n________() { ... }",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "mgs-read-getter",
      prompt: "A class has `get area() { ... }`. How do you read the area of `room`?",
      options: [
        {
          id: "a",
          text: "`room.area`",
          explanation: "Right. A getter is read like a property; its code runs on every read.",
        },
        {
          id: "b",
          text: "`room.area()`",
          explanation:
            "No. That reads the number, then tries to call it as a function, which throws a TypeError.",
        },
        {
          id: "c",
          text: "`room.get.area`",
          explanation: "No. get is only written in the class body, never when reading.",
        },
        {
          id: "d",
          text: "`room.getArea()`",
          explanation: "No. There is no method called getArea; the getter's name is area.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "mgs-setter-runs",
      prompt: "When does a setter `set level(value) { ... }` run?",
      options: [
        {
          id: "a",
          text: "When code assigns to `level`, as in `radio.level = 7`",
          explanation: "Right. The assigned value arrives as the setter's parameter.",
        },
        {
          id: "b",
          text: "When code reads `radio.level`",
          explanation: "No. Reading runs the getter of the same name, if there is one.",
        },
        {
          id: "c",
          text: "Only once, when the object is made",
          explanation: "No. It runs on every assignment, including one inside the constructor.",
        },
        {
          id: "d",
          text: "When you call `radio.level(7)`",
          explanation: "No. A setter is never called with brackets; you assign to it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "mgs-setter-loop",
      prompt: "What happens with `set level(value) { this.level = value; }`?",
      options: [
        {
          id: "a",
          text: "It calls itself forever and stops with a RangeError",
          explanation:
            "Right. Assigning to this.level runs the same setter again. Store the value under another name, such as _level.",
        },
        {
          id: "b",
          text: "It stores the value normally",
          explanation: "No. Inside the setter, this.level = ... is another call to the setter.",
        },
        {
          id: "c",
          text: "It is a SyntaxError",
          explanation: "No. The code is valid; the problem only shows when it runs.",
        },
        {
          id: "d",
          text: "The value is ignored without an error",
          explanation: "No. The repeated calls fill the call stack until the program stops.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "mgs-chain-return",
      prompt: 'For `list.add("a").add("b")` to work, what must `add` give back?',
      options: [
        {
          id: "a",
          text: "`this`, the object it was called on",
          explanation: "Right. The second add then runs on the same object.",
        },
        {
          id: "b",
          text: "Nothing",
          explanation:
            "No. Then add gives back undefined, and calling .add on undefined throws a TypeError.",
        },
        {
          id: "c",
          text: "The item it added",
          explanation:
            'No. The next call would then run on the string "a", which has no add method.',
        },
        {
          id: "d",
          text: "`true`",
          explanation: "No. A boolean has no add method either; only the object does.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "mgs-tostring",
      prompt:
        "Which method does JavaScript call for `` `Total: ${order}` `` when `order` is an instance?",
      options: [
        {
          id: "a",
          text: "`toString()`",
          explanation:
            "Right. Your own toString sits earlier in the chain than the one on Object.prototype, so it wins.",
        },
        {
          id: "b",
          text: "`toJSON()`",
          explanation: "No. toJSON is called by JSON.stringify, not by template literals.",
        },
        {
          id: "c",
          text: "`console.log()`",
          explanation: "No. Building a string never prints anything.",
        },
        {
          id: "d",
          text: "The constructor",
          explanation: "No. The constructor runs only when the object is made with new.",
        },
      ],
      correct: ["a"],
    },
  ],
});
