import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const BOOK_TAIL = [
  "",
  'const book = new Book("The Salt Road", "Mira Okafor", 312);',
  "render(book);",
];

const book = (self: string) =>
  js(
    'import { render } from "hoist/card";',
    "",
    "// Write the Book class here.",
    "class Book {",
    "  constructor(title, author, pages) {",
    `    ${self}title = title;`,
    `    ${self}author = author;`,
    `    ${self}pages = pages;`,
    "  }",
    "}",
    ...BOOK_TAIL,
  );

const ticket = (make: string, read: string) =>
  js(
    "class Ticket {",
    "  constructor(film, seat) {",
    "    this.film = film;",
    "    this.seat = seat;",
    "  }",
    "  label() {",
    "    return `${this.film}, seat ${this.seat}`;",
    "  }",
    "}",
    "",
    `const ticket = ${make};`,
    `console.log(${read});`,
  );

const JARS = js(
  "class Jar {",
  "  sweets = 0;",
  "  constructor(label) {",
  "    this.label = label;",
  "  }",
  "  fill(n) {",
  "    this.sweets = this.sweets + n;",
  "  }",
  "}",
  "",
  'const a = new Jar("Lemon");',
  'const b = new Jar("Mint");',
  "a.fill(5);",
  "b.fill(2);",
  "a.fill(1);",
  "console.log(a.sweets, b.sweets);",
  "console.log(a.fill === b.fill);",
  "console.log(b instanceof Jar);",
);

const SHAPE_HEAD = ['import { move, turn, color } from "hoist/pen";', ""];
const SHAPE_TAIL = [
  "",
  'const triangle = new Shape(3, 100, "crimson");',
  'const hexagon = new Shape(6, 50, "teal");',
  "triangle.draw();",
  "hexagon.draw();",
];
const shape = (size: string) =>
  js(
    ...SHAPE_HEAD,
    "// Write the Shape class here.",
    "class Shape {",
    "  constructor(sides, size, ink) {",
    "    this.sides = sides;",
    "    this.size = size;",
    "    this.ink = ink;",
    "  }",
    "  draw() {",
    "    color(this.ink);",
    "    for (let i = 0; i < this.sides; i++) {",
    `      move(${size});`,
    "      turn(360 / this.sides);",
    "    }",
    "  }",
    "}",
    ...SHAPE_TAIL,
  );

const timer = (self: string, make: string, check: string) =>
  js(
    "class Timer {",
    "  constructor(minutes) {",
    `    ${self}.minutes = minutes;`,
    "  }",
    "  seconds() {",
    "    return this.minutes * 60;",
    "  }",
    "}",
    "",
    `const eggs = ${make} Timer(4);`,
    "console.log(eggs.seconds());",
    `console.log(eggs ${check} Timer);`,
  );

export default defineLesson({
  slug: "classes",
  track: "objects-and-classes",
  title: "Classes and constructors",
  summary:
    "Write classes with a constructor and shared methods, make instances with new, add class fields, and check an object's class with instanceof.",
  minutes: 30,
  access: "pro",
  concepts: ["classes", "constructors", "instances", "class-fields", "instanceof", "prototypes"],
  glossary: ["class", "constructor", "new-operator", "instance", "class-field", "instanceof"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-class-syntax.mdx"),
      example: {
        files: {
          "main.js": js(
            "class Plant {",
            "  constructor(name, waterEvery) {",
            "    this.name = name;",
            "    this.waterEvery = waterEvery;",
            "  }",
            "  describe() {",
            "    return `${this.name}: water every ${this.waterEvery} days`;",
            "  }",
            "}",
            "",
            'const fern = new Plant("Fern", 3);',
            'const cactus = new Plant("Cactus", 21);',
            "console.log(fern.describe());",
            "console.log(cactus.describe());",
            "console.log(fern);",
            "console.log(Object.getPrototypeOf(fern) === Plant.prototype);",
            "console.log(fern.describe === cactus.describe);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "book-card",
        type: "code",
        prompt:
          "The card helper draws an instance like any object: `title` becomes the heading and every other own property becomes a row. Write a class `Book` whose constructor takes `title`, `author` and `pages` and stores each one on the new object under the same name. The lines at the bottom make a book and draw its card.",
        mode: "canvas",
        starter: {
          "main.js": js(
            'import { render } from "hoist/card";',
            "",
            "// Write the Book class here.",
            ...BOOK_TAIL,
          ),
        },
        solution: { "main.js": book("this.") },
        wrongExample: { "main.js": book("") },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "Book", kind: "class" },
            message: "Book should be declared as a class.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "The Salt Road" }],
            message: "The card's heading should be the book's title, stored by the constructor.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ author: "Mira Okafor", pages: 312 }],
            message: "The card should show the author and the number of pages, as a number.",
          },
        ],
        hints: [
          "Start with `class Book {` and put a `constructor` with three parameters inside.",
          "Inside the constructor, `this` is the new object. `this.title = title;` stores the argument as an own property. See the section on class syntax and [constructor](/reference/constructor).",
          "class Book {\n  constructor(title, author, pages) {\n    this._____ = title;\n    this.______ = author;\n    this._____ = pages;\n  }\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-fields-and-new.mdx"),
      example: {
        files: {
          "main.js": js(
            "class Counter {",
            "  count = 0;",
            "  step = 1;",
            "  constructor(label) {",
            "    this.label = label;",
            "  }",
            "  add() {",
            "    this.count = this.count + this.step;",
            "  }",
            "}",
            "",
            'const laps = new Counter("Laps");',
            "laps.add();",
            "laps.add();",
            "console.log(laps);",
            "console.log(laps instanceof Counter);",
            'console.log({ count: 2, step: 1, label: "Laps" } instanceof Counter);',
            "console.log(typeof Counter);",
            "console.log(Object.keys(laps));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ticket-new",
        type: "fix",
        prompt:
          "This program should print `Night Train, seat F7`. Instead it stops with `TypeError: Class constructor Ticket cannot be invoked without 'new'`. Fix the line that makes the ticket.",
        mode: "console",
        starter: { "main.js": ticket('Ticket("Night Train", "F7")', "ticket.label()") },
        solution: { "main.js": ticket('new Ticket("Night Train", "F7")', "ticket.label()") },
        wrongExample: { "main.js": ticket('new Ticket("Night Train", "F7")', "ticket.label") },
        checks: [
          {
            type: "value",
            name: "ticket.seat",
            expected: "F7",
            message: "ticket should be a Ticket instance with the seat it was made with.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Night Train, seat F7",
            message: "The console should show the ticket's label: the film, then the seat.",
          },
        ],
        hints: [
          "Read the error: which word does it say is missing, and on which line?",
          "A class is only ever called with `new` in front, which makes the object and runs the constructor. See the section on fields and `new` and [new operator](/reference/new-operator).",
          'const ticket = ___ Ticket("Night Train", "F7");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "order-bulb",
        type: "order",
        prompt:
          "Arrange the lines into a program that declares a `Bulb` class and prints how many units of energy a 60-watt bulb uses in 50 hours: `3`. One line is not needed.",
        mode: "console",
        lines: [
          "class Bulb {",
          "  constructor(watts) {",
          "    this.watts = watts;",
          "  } // end constructor",
          "  cost(hours) {",
          "    return (this.watts * hours) / 1000;",
          "  } // end cost",
          "} // end class",
          "const bulb = new Bulb(60);",
          "console.log(bulb.cost(50));",
          "const bulb = Bulb(60);",
        ],
        accepted: [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
          [0, 4, 5, 6, 1, 2, 3, 7, 8, 9],
        ],
        wrongOrder: [8, 0, 1, 2, 3, 4, 5, 6, 7, 9],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "3",
            message: "The program should print the energy the bulb uses in 50 hours.",
          },
        ],
        hints: [
          "A class must be declared before the line that uses it.",
          "Inside the class, each method's closing line follows its body. The bulb is made with `new`. See the section on fields and `new` and [JavaScript class](/reference/class).",
          "class Bulb {\n  constructor(watts) { ... }\n  cost(hours) { ... }\n}\nconst bulb = ___ Bulb(60);\nconsole.log(bulb.cost(50));",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "two-jars",
        type: "predict",
        prompt:
          "Two jars are made from one class and filled. Type the three lines the program prints. Then run it to check.",
        mode: "console",
        starter: { "main.js": JARS },
        solution: { "main.js": JARS },
        answer: "6 2\ntrue\ntrue",
        wrongAnswer: "8 8\nfalse\ntrue",
        hints: [
          "Does each jar have its own `sweets`, or do they share one? And where does `fill` live?",
          "A class field gives every instance its own copy, so the jars count separately. Methods live once on the class's prototype, so both jars share the same `fill`. See the section on fields and `new` and [class field](/reference/class-field).",
          "_ 2\n____\ntrue",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "shape-draws",
        type: "code",
        prompt:
          "Write a class `Shape` that draws itself with the pen. Its constructor takes `sides`, `size` and `ink` (a colour) and stores them. Its `draw()` method sets the pen colour to the shape's ink, then draws one line of length `size` per side, turning `360 / sides` degrees after each line. The lines at the bottom make a crimson triangle and a teal hexagon and draw both.",
        mode: "canvas",
        starter: { "main.js": js(...SHAPE_HEAD, "// Write the Shape class here.", ...SHAPE_TAIL) },
        solution: { "main.js": shape("this.size") },
        wrongExample: { "main.js": shape("size") },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "Shape", kind: "class" },
            message: "Shape should be declared as a class.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            countOf: "move",
            exactly: 9,
            message:
              "Each shape should draw one line per side: 3 for the triangle and 6 for the hexagon.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "color", args: ["crimson"] },
              { fn: "move", args: [100] },
              { fn: "color", args: ["teal"] },
              { fn: "move", args: [50] },
            ],
            message:
              "Each shape should draw in its own ink and size: the triangle first, then the hexagon.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            predicate: "drawsClosedShape",
            args: [6],
            message:
              "The hexagon should close up: turn by 360 divided by the number of sides after every line.",
          },
        ],
        hints: [
          "Copy the shape of the Book class: a constructor that stores three things, then a `draw()` method below it.",
          "Inside `draw`, read the shape's own values with `this.`: `this.ink`, `this.size`, `this.sides`. A `for` loop runs once per side. See the section on class syntax and [JavaScript class](/reference/class).",
          "class Shape {\n  constructor(sides, size, ink) {\n    this.sides = sides;\n    this.size = size;\n    this.ink = ink;\n  }\n  draw() {\n    color(this.___);\n    for (let i = 0; i < this._____; i++) {\n      move(this.____);\n      turn(___ / this._____);\n    }\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "egg-timer",
        type: "blanks",
        prompt:
          "Fill in the blanks so that the constructor stores the minutes on the new object, `eggs` is made from the class, and the program prints `240` and then `true`.",
        mode: "console",
        starter: { "main.js": timer("{{self}}", "{{make}}", "{{check}}") },
        solution: { "main.js": timer("this", "new", "instanceof") },
        blanks: [
          { id: "self", answer: "this" },
          { id: "make", answer: "new" },
          { id: "check", answer: "instanceof" },
        ],
        wrongExample: { "main.js": timer("this", "", "instanceof") },
        checks: [
          {
            type: "value",
            name: "eggs.minutes",
            expected: 4,
            message: "eggs should be a Timer instance that holds its own minutes.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "240\ntrue",
            message: "The console should show the timer's seconds, then whether eggs is a Timer.",
          },
        ],
        hints: [
          "The three blanks are three keywords from this lesson: one for the new object, one to make it, one to test it.",
          "In the constructor, the new object is `this`. `new` makes an instance, and `instanceof` asks which class made an object. See the section on class syntax and [instanceof](/reference/instanceof).",
          "____.minutes = minutes;\nconst eggs = ___ Timer(4);\nconsole.log(eggs __________ Timer);",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "classes-new-steps",
      prompt: 'Which of these does `new Plant("Fern", 3)` NOT do?',
      options: [
        {
          id: "a",
          text: "Copy every method of `Plant` onto the new object",
          explanation:
            "Right, it does not. Methods stay on Plant.prototype and the instance reaches them through the chain.",
        },
        {
          id: "b",
          text: "Make a new empty object linked to `Plant.prototype`",
          explanation: "It does do this: that link is how the instance finds its methods.",
        },
        {
          id: "c",
          text: "Run the constructor with `this` set to the new object",
          explanation: "It does do this: that is how the constructor fills in the own properties.",
        },
        {
          id: "d",
          text: "Give back the new object",
          explanation: "It does do this: the constructor needs no return statement.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "classes-methods-live",
      prompt: "Where is a method written in a class body stored?",
      options: [
        {
          id: "a",
          text: "Once, on the class's prototype, shared by all instances",
          explanation: "Right. That is why fern.describe === cactus.describe is true.",
        },
        {
          id: "b",
          text: "On every instance, as an own property",
          explanation: "No. Object.keys(instance) lists only fields and constructor properties.",
        },
        {
          id: "c",
          text: "In a global variable with the method's name",
          explanation: "No. Methods are only reachable through the class's objects.",
        },
        {
          id: "d",
          text: "Inside the constructor",
          explanation: "No. The constructor runs once per object; methods are defined beside it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "classes-without-new",
      prompt: 'What happens when you call a class without `new`, as in `Plant("Fern", 3)`?',
      options: [
        {
          id: "a",
          text: "The program stops with a TypeError",
          explanation:
            "Right. The message reads Class constructor Plant cannot be invoked without 'new'.",
        },
        {
          id: "b",
          text: "It returns `undefined` quietly",
          explanation: "No. Classes refuse to run without new and stop the program instead.",
        },
        {
          id: "c",
          text: "It makes an instance anyway",
          explanation: "No. new is the only way to make an instance from a class.",
        },
        {
          id: "d",
          text: "It stops with a SyntaxError",
          explanation:
            "No. The code is valid; the problem is found while it runs, so it is a TypeError.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "classes-field",
      prompt: "A class body contains `score = 0;`. What is that?",
      options: [
        {
          id: "a",
          text: "A class field: every instance gets its own `score`, starting at 0",
          explanation:
            "Right. Each new object gets a separate copy before the constructor's lines run.",
        },
        {
          id: "b",
          text: "One `score` variable shared by every instance",
          explanation:
            "No. Fields are per instance, so changing one object's score leaves the others alone.",
        },
        {
          id: "c",
          text: "A syntax error, because it needs `let`",
          explanation: "No. Fields are written without let or const.",
        },
        {
          id: "d",
          text: "A method called `score`",
          explanation: "No. A method has round brackets and a body; this is a value.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "classes-instanceof",
      prompt: "When is `x instanceof Plant` true?",
      options: [
        {
          id: "a",
          text: "When `Plant.prototype` is on `x`'s prototype chain, as for `new Plant(...)`",
          explanation: "Right. Objects made with new Plant link to Plant.prototype.",
        },
        {
          id: "b",
          text: "When `x` has the same properties as a plant",
          explanation:
            "No. An object literal with the same properties is still not a Plant instance.",
        },
        {
          id: "c",
          text: "When `x` has a property called `Plant`",
          explanation: "No. instanceof never looks at property names.",
        },
        {
          id: "d",
          text: "Always, for any object",
          explanation: "No. Only objects made by the class (or one built on it) count.",
        },
      ],
      correct: ["a"],
    },
  ],
});
