import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const TICKET = [
  "class Ticket {",
  "  constructor(event, price) {",
  "    this.event = event;",
  "    this.price = price;",
  "  }",
  "  describe() {",
  "    return `${this.event}: $${this.price}`;",
  "  }",
  "}",
];

const STUDENT_SCAFFOLD = [
  'const student = new StudentTicket("Film club", 8, "Hillside College");',
  "console.log(student.describe());",
  "console.log(student.school);",
];

const studentTicket = (superCall: string) => [
  "class StudentTicket extends Ticket {",
  "  constructor(event, price, school) {",
  `    ${superCall};`,
  "    this.school = school;",
  "  }",
  "}",
];

const vip = (body: string[]) =>
  js(
    ...TICKET,
    "",
    "class VipTicket extends Ticket {",
    "  constructor(event, price, lounge) {",
    ...body,
    "  }",
    "}",
    "",
    'const vip = new VipTicket("Jazz night", 60, "Blue Room");',
    "console.log(vip.describe());",
    "console.log(`Lounge: ${vip.lounge}`);",
  );

const PEN_SHAPES = [
  'import { penUp, penDown, goto, color, move, turn, circle } from "hoist/pen";',
  "",
  "class Shape {",
  "  constructor(x, y, colour) {",
  "    this.x = x;",
  "    this.y = y;",
  "    this.colour = colour;",
  "  }",
  "  draw() {",
  "    penUp();",
  "    goto(this.x, this.y);",
  "    penDown();",
  "    color(this.colour);",
  "    this.outline();",
  "  }",
  "  outline() {}",
  "  describe() {",
  "    return `a shape at (${this.x}, ${this.y})`;",
  "  }",
  "}",
  "",
  "class Square extends Shape {",
  "  constructor(x, y, colour, side) {",
  "    super(x, y, colour);",
  "    this.side = side;",
  "  }",
  "  outline() {",
  "    for (let i = 0; i < 4; i++) {",
  "      move(this.side);",
  "      turn(90);",
  "    }",
  "  }",
  "}",
];

const triangle = (angle: string) => [
  "class Triangle extends Shape {",
  "  constructor(x, y, colour, side) {",
  "    super(x, y, colour);",
  "    this.side = side;",
  "  }",
  "  outline() {",
  "    for (let i = 0; i < 3; i++) {",
  "      move(this.side);",
  `      turn(${angle});`,
  "    }",
  "  }",
  "}",
];

const shapesLoop = (list: string) => [
  `const shapes = [${list}];`,
  "for (const shape of shapes) {",
  "  shape.draw();",
  "}",
];

const megaphone = (ext: string, parent: string) =>
  js(
    "class Speaker {",
    "  constructor(name) {",
    "    this.name = name;",
    "  }",
    "  announce(text) {",
    "    return `${this.name}: ${text}`;",
    "  }",
    "}",
    "",
    `class Megaphone ${ext} Speaker {`,
    "  announce(text) {",
    `    return ${parent}.announce(text).toUpperCase();`,
    "  }",
    "}",
    "",
    'const guide = new Megaphone("Guide");',
    'console.log(guide.announce("the bus leaves at noon"));',
  );

const WHO_ANSWERS = js(
  "class Ticket {",
  "  describe() {",
  '    return "Entry ticket";',
  "  }",
  "  price() {",
  "    return 20;",
  "  }",
  "}",
  "",
  "class VipTicket extends Ticket {",
  "  describe() {",
  "    return `${super.describe()} with lounge`;",
  "  }",
  "}",
  "",
  "const vip = new VipTicket();",
  "console.log(vip.describe());",
  "console.log(vip.price());",
  "console.log(vip instanceof Ticket);",
  "console.log(new Ticket() instanceof VipTicket);",
);

export default defineLesson({
  slug: "inheritance",
  track: "objects-and-classes",
  title: "Inheritance and super",
  summary:
    "Build one class on top of another with extends, call the parent with super, override methods and check an object's family with instanceof.",
  minutes: 25,
  access: "pro",
  concepts: ["classes", "inheritance", "extends", "super", "method-overriding", "instanceof"],
  glossary: ["inheritance", "subclass", "super-keyword", "method-overriding", "instanceof"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-extends-and-super.mdx"),
      example: {
        files: {
          "main.js": js(
            ...TICKET,
            "",
            "class VipTicket extends Ticket {",
            "  constructor(event, price, lounge) {",
            "    super(event, price);",
            "    this.lounge = lounge;",
            "  }",
            "}",
            "",
            'const vip = new VipTicket("Jazz night", 60, "Blue Room");',
            "console.log(vip.describe());",
            "console.log(vip.lounge);",
            "console.log(vip.price);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "student-ticket",
        type: "code",
        prompt:
          "Write a class `StudentTicket` that extends `Ticket`. Its constructor takes `event`, `price` and `school`. It hands the event and price to the parent constructor, then stores `school` on the new object. The lines at the bottom make a student ticket and print what it knows.",
        mode: "console",
        starter: {
          "main.js": js(
            ...TICKET,
            "",
            "// Write class StudentTicket here.",
            "",
            "",
            ...STUDENT_SCAFFOLD,
          ),
        },
        solution: {
          "main.js": js(
            ...TICKET,
            "",
            "// Write class StudentTicket here.",
            ...studentTicket("super(event, price)"),
            "",
            ...STUDENT_SCAFFOLD,
          ),
        },
        wrongExample: {
          "main.js": js(...TICKET, "", ...studentTicket("super()"), "", ...STUDENT_SCAFFOLD),
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "extends" },
            message: "StudentTicket should be built on Ticket with `extends`.",
          },
          {
            type: "value",
            name: "student.event",
            expected: "Film club",
            message:
              "The parent constructor should set the ticket's event, so pass the event and price on with `super`.",
          },
          {
            type: "value",
            name: "student.school",
            expected: "Hillside College",
            message: "The student ticket should store the school it was given.",
          },
          {
            type: "call",
            fn: "student.describe",
            args: [],
            expected: "Film club: $8",
            message:
              "A student ticket should describe itself with the method it inherits from Ticket.",
          },
        ],
        hints: [
          "Start with `class StudentTicket extends Ticket {` and give it a constructor with three parameters.",
          "The first line of the constructor calls the parent's constructor with the values it needs. Only after that can you use `this`. See the section on extends and super and [super keyword](/reference/super-keyword).",
          "class StudentTicket _______ Ticket {\n  constructor(event, price, school) {\n    _____(event, _____);\n    this.school = ______;\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "super-first",
        type: "fix",
        prompt:
          "This program should print the VIP ticket and its lounge. Instead it stops with `ReferenceError: Must call super constructor in derived class before accessing 'this' or returning from derived constructor`. Fix the `VipTicket` constructor.",
        mode: "console",
        starter: {
          "main.js": vip(["    this.lounge = lounge;", "    super(event, price);"]),
        },
        solution: {
          "main.js": vip(["    super(event, price);", "    this.lounge = lounge;"]),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Jazz night: $60\nLounge: Blue Room",
            message: "The console should show the ticket's description, then its lounge.",
          },
          {
            type: "value",
            name: "vip.lounge",
            expected: "Blue Room",
            message: "The VIP ticket should keep the lounge it was given.",
          },
        ],
        hints: [
          "Read the error: what must happen before the constructor touches `this`?",
          "In a subclass, the object only exists once the parent constructor has run, so `super(...)` has to come before any line that uses `this`. See the section on extends and super and [subclass](/reference/subclass).",
          "    _____(event, price);\n    this.lounge = lounge;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-overriding.mdx"),
      example: {
        files: {
          "main.js": js(
            ...PEN_SHAPES,
            "",
            "class Dot extends Shape {",
            "  constructor(x, y, colour, radius) {",
            "    super(x, y, colour);",
            "    this.radius = radius;",
            "  }",
            "  outline() {",
            "    circle(this.radius);",
            "  }",
            "}",
            "",
            ...shapesLoop('new Square(-150, -60, "teal", 100), new Dot(90, 20, "tomato", 50)'),
            "console.log(shapes[0].describe());",
            "console.log(shapes[0] instanceof Square, shapes[0] instanceof Shape);",
            "console.log(shapes[1] instanceof Square);",
          ),
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "megaphone",
        type: "blanks",
        prompt:
          "A megaphone is a speaker that shouts. Fill in the blanks so `Megaphone` extends `Speaker` and its `announce` builds on the parent's `announce`, then turns the result into capitals. The program should print `GUIDE: THE BUS LEAVES AT NOON`.",
        mode: "console",
        starter: { "main.js": megaphone("{{ext}}", "{{parent}}") },
        solution: { "main.js": megaphone("extends", "super") },
        blanks: [
          { id: "ext", answer: "extends" },
          { id: "parent", answer: "super" },
        ],
        wrongExample: { "main.js": megaphone("extends", "this") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "GUIDE: THE BUS LEAVES AT NOON",
            message: "The console should show the speaker's name and the message, all in capitals.",
          },
          {
            type: "call",
            fn: "guide.announce",
            args: ["stay together"],
            expected: "GUIDE: STAY TOGETHER",
            message: "A megaphone should shout any message, with the speaker's name in front.",
          },
        ],
        hints: [
          "The first blank links the two classes. The second blank names whose `announce` you want to run.",
          "`this.announce` would call the megaphone's own method again and again, forever. `super.announce` runs the parent's version on the same object. See the section on overriding and [method overriding](/reference/method-overriding).",
          "class Megaphone _______ Speaker {\n  announce(text) {\n    return _____.announce(text).toUpperCase();\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "triangle-shape",
        type: "code",
        prompt:
          'Add a `Triangle` subclass of `Shape`. Its constructor takes `x`, `y`, `colour` and `side`, like `Square`. Override `outline()` so it draws three sides of length `this.side`, turning 120 degrees after each. Then add `new Triangle(40, -80, "purple", 90)` to the `shapes` array, so the loop draws it with the square.',
        mode: "canvas",
        starter: {
          "main.js": js(
            ...PEN_SHAPES,
            "",
            "// Write class Triangle here.",
            "",
            "",
            ...shapesLoop('new Square(-160, -60, "teal", 100)'),
          ),
        },
        solution: {
          "main.js": js(
            ...PEN_SHAPES,
            "",
            "// Write class Triangle here.",
            ...triangle("120"),
            "",
            ...shapesLoop(
              'new Square(-160, -60, "teal", 100), new Triangle(40, -80, "purple", 90)',
            ),
          ),
        },
        wrongExample: {
          "main.js": js(
            ...PEN_SHAPES,
            "",
            ...triangle("60"),
            "",
            ...shapesLoop(
              'new Square(-160, -60, "teal", 100), new Triangle(40, -80, "purple", 90)',
            ),
          ),
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "Triangle", kind: "class" },
            message: "The program should declare a class called Triangle.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "goto", args: [40, -80] },
              { fn: "color", args: ["purple"] },
            ],
            message:
              "The triangle should be drawn through the draw() it inherits, which goes to its position and sets its colour first.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "move", args: [90] },
              { fn: "turn", args: [120] },
              { fn: "move", args: [90] },
              { fn: "turn", args: [120] },
              { fn: "move", args: [90] },
              { fn: "turn", args: [120] },
            ],
            message:
              "The triangle's outline should be three sides of 90, each followed by a turn of 120 degrees.",
          },
        ],
        hints: [
          "Copy the shape of `Square`: a constructor that calls `super` and stores the side, and an `outline()` with a loop.",
          "Override only `outline()`. The inherited `draw()` already moves the pen and sets the colour, then calls `this.outline()`, which finds the triangle's version. See the section on overriding and [inheritance](/reference/inheritance).",
          "class Triangle extends _____ {\n  constructor(x, y, colour, side) {\n    _____(x, y, colour);\n    this.side = ____;\n  }\n  outline() {\n    for (let i = 0; i < _; i++) {\n      move(this.____);\n      turn(___);\n    }\n  }\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-when-it-fits.mdx"),
      example: {
        files: {
          "main.js": js(
            "class Shape {",
            "  constructor(name) {",
            "    this.name = name;",
            "  }",
            "  area() {",
            "    return 0;",
            "  }",
            "  describe() {",
            "    return `${this.name}: area ${this.area()}`;",
            "  }",
            "}",
            "",
            "class Rect extends Shape {",
            "  constructor(width, height) {",
            '    super("rectangle");',
            "    this.width = width;",
            "    this.height = height;",
            "  }",
            "  area() {",
            "    return this.width * this.height;",
            "  }",
            "}",
            "",
            "class Square extends Rect {",
            "  constructor(side) {",
            "    super(side, side);",
            '    this.name = "square";',
            "  }",
            "}",
            "",
            'const shapes = [new Rect(2, 3), new Square(4), new Shape("blob")];',
            "for (const shape of shapes) {",
            "  console.log(shape.describe());",
            "}",
            "console.log(shapes.filter((shape) => shape instanceof Rect).length);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "who-answers",
        type: "predict",
        prompt:
          "Which class answers each call? Read the program and type the four lines it prints, then run it to check.",
        mode: "console",
        starter: { "main.js": WHO_ANSWERS },
        solution: { "main.js": WHO_ANSWERS },
        answer: "Entry ticket with lounge\n20\ntrue\nfalse",
        wrongAnswer: "Entry ticket\n20\ntrue\ntrue",
        hints: [
          "For each call, look on `VipTicket` first. If the method is not there, look on `Ticket`.",
          "`describe` is overridden, and its `super.describe()` runs the parent's version first. `price` is only on `Ticket`, so it is inherited. `instanceof` is true for the class and its parents, not its children. See the section on overriding and [instanceof](/reference/instanceof).",
          "Entry ticket ____ ______\n__\n____\n_____",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "inheritance-super-first",
      prompt: "In a subclass constructor, what must happen before the code uses `this`?",
      options: [
        {
          id: "a",
          text: "`super(...)` must be called",
          explanation:
            "Right. The parent constructor creates and sets up the object; until it runs there is no this to use.",
        },
        {
          id: "b",
          text: "Every property must be declared with `let`",
          explanation: "No. Properties are set with this.name = value, never with let.",
        },
        {
          id: "c",
          text: "The parent class must be created with `new`",
          explanation:
            "No. You never make a parent object yourself; super(...) runs the parent constructor on the new object.",
        },
        {
          id: "d",
          text: "Nothing: `this` can be used anywhere in the constructor",
          explanation:
            "No. Touching this before super(...) throws a ReferenceError in a subclass constructor.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "inheritance-default-constructor",
      prompt:
        '`class Puppy extends Dog {}` has no constructor. What happens with `new Puppy("Rex", 2)`?',
      options: [
        {
          id: "a",
          text: 'Dog\'s constructor runs with `"Rex"` and `2`',
          explanation:
            "Right. A subclass without a constructor gets one that passes every argument on to super.",
        },
        {
          id: "b",
          text: "An error, because every class needs a constructor",
          explanation: "No. JavaScript supplies a constructor when you leave it out.",
        },
        {
          id: "c",
          text: "An empty object with no properties",
          explanation: "No. The parent constructor still runs and sets its properties.",
        },
        {
          id: "d",
          text: "The arguments are ignored",
          explanation: "No. They are handed on to the parent constructor unchanged.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "inheritance-instanceof",
      prompt:
        "`Square extends Shape` and `const sq = new Square(10);`. What is `sq instanceof Shape`?",
      options: [
        {
          id: "a",
          text: "`true`",
          explanation:
            "Right. instanceof checks the whole chain, so a square is an instance of Square and of Shape.",
        },
        {
          id: "b",
          text: "`false`, because sq was made with Square",
          explanation: "No. instanceof looks up the chain, not only at the class used with new.",
        },
        {
          id: "c",
          text: '`"Square"`',
          explanation: "No. instanceof always gives true or false.",
        },
        {
          id: "d",
          text: "A TypeError",
          explanation: "No. Any object can be tested against any class.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "inheritance-super-method",
      prompt:
        "A subclass overrides `describe()` and wants to reuse the parent's result. Which line does that?",
      options: [
        {
          id: "a",
          text: '`return super.describe() + "!";`',
          explanation: "Right. super.describe() runs the parent's version on the same object.",
        },
        {
          id: "b",
          text: '`return this.describe() + "!";`',
          explanation:
            "No. That calls the subclass's own describe again, which never ends: Maximum call stack size exceeded.",
        },
        {
          id: "c",
          text: '`return Shape() + "!";`',
          explanation: "No. A class cannot be called like a plain function.",
        },
        {
          id: "d",
          text: '`return super() + "!";`',
          explanation:
            "No. super() with brackets only calls the parent constructor, inside a constructor.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "inheritance-is-a",
      prompt: "Which pair is the best fit for `extends`?",
      options: [
        {
          id: "a",
          text: "A savings account and a bank account",
          explanation:
            "Right. A savings account is a bank account with something extra, so it can extend it.",
        },
        {
          id: "b",
          text: "A car and its engine",
          explanation:
            "No. A car has an engine; it is not a kind of engine. Hold the engine as a property.",
        },
        {
          id: "c",
          text: "A playlist and a song",
          explanation: "No. A playlist has songs. Inheritance would make it a song.",
        },
        {
          id: "d",
          text: "A torch and a battery",
          explanation: "No. A torch has a battery, which calls for composition, not inheritance.",
        },
      ],
      correct: ["a"],
    },
  ],
});
