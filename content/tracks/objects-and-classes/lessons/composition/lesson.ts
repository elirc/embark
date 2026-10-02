import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const BATTERY = [
  "class Battery {",
  "  constructor(charge) {",
  "    this.charge = charge;",
  "  }",
  "  use(amount) {",
  "    if (this.charge < amount) {",
  "      return false;",
  "    }",
  "    this.charge -= amount;",
  "    return true;",
  "  }",
  "}",
];

const torch = (call: string) => [
  "class Torch {",
  "  constructor(battery) {",
  "    this.battery = battery;",
  "  }",
  "  shine() {",
  `    return ${call}(10) ? "Bright light" : "Flat battery";`,
  "  }",
  "}",
];

const SENSOR = [
  "class Sensor {",
  "  constructor(readings) {",
  "    this.readings = readings;",
  "  }",
  "  latest() {",
  "    return this.readings[this.readings.length - 1];",
  "  }",
  "}",
];

const THERMOSTAT_SCAFFOLD = [
  "const home = new Thermostat(21, new Sensor([18, 19, 19.5]));",
  "const office = new Thermostat(20, new Sensor([22, 23]));",
  "console.log(home.status());",
  "console.log(office.status());",
];

const rover = (beep: string, fn: string, part: string) =>
  js(
    "const canBeep = {",
    ...beep.split("\n"),
    "};",
    "const canRoll = {",
    "  roll(distance) {",
    "    this.position += distance;",
    "    return this.position;",
    "  },",
    "};",
    "",
    `const rover = Object.${fn}({ name: "Rover", position: 0 }, ${part}, canRoll);`,
    "rover.roll(5);",
    "rover.roll(3);",
    "console.log(rover.beep());",
    "console.log(rover.position);",
  );

const BEEP_METHOD = "  beep() {\n    return `${this.name} says beep`;\n  },";
const BEEP_ARROW = "  beep: () => `${this.name} says beep`,";

const STAMP = [
  'import { penUp, penDown, goto, move, turn, color } from "hoist/pen";',
  "",
  "class Stamp {",
  "  constructor(x, y, shape, size = 60) {",
  "    this.x = x;",
  "    this.y = y;",
  "    this.shape = shape;",
  "    this.size = size;",
  "  }",
  "  draw() {",
  "    penUp();",
  "    goto(this.x, this.y);",
  "    penDown();",
  "    this.shape.draw(this.size);",
  "  }",
  "}",
  "",
  "const square = {",
  "  draw(size) {",
  '    color("teal");',
  "    for (let i = 0; i < 4; i++) {",
  "      move(size);",
  "      turn(90);",
  "    }",
  "  },",
  "};",
];

const star = (angle: string) => [
  "const star = {",
  "  draw(size) {",
  '    color("gold");',
  "    for (let i = 0; i < 5; i++) {",
  "      move(size);",
  `      turn(${angle});`,
  "    }",
  "  },",
  "};",
];

const stampLoop = (list: string) => [
  `const stamps = [${list}];`,
  "for (const stamp of stamps) {",
  "  stamp.draw();",
  "}",
];

const LATER_WINS = js(
  "const canGreet = {",
  "  greet() {",
  "    return `Hi, I am ${this.name}`;",
  "  },",
  "};",
  "const canWave = {",
  "  greet() {",
  '    return "*waves*";',
  "  },",
  "  wave() {",
  "    return `${this.name} waves`;",
  "  },",
  "};",
  "",
  'const bot = Object.assign({ name: "Pip" }, canGreet, canWave);',
  "console.log(bot.greet());",
  "console.log(bot.wave());",
  "console.log(Object.keys(bot).length);",
);

export default defineLesson({
  slug: "composition",
  track: "objects-and-classes",
  title: "Composition over inheritance",
  summary:
    "Build objects from parts they hold and delegate to, mix in behaviour with Object.assign, and pass strategy objects to constructors instead of growing deep class trees.",
  minutes: 25,
  access: "pro",
  concepts: ["classes", "composition", "delegation", "mixins", "object-assign", "strategy-objects"],
  glossary: ["composition", "delegation", "mixin", "strategy-object"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-has-a.mdx"),
      example: {
        files: {
          "main.js": js(
            ...BATTERY,
            "",
            ...torch("this.battery.use"),
            "",
            "const torch = new Torch(new Battery(25));",
            "console.log(torch.shine());",
            "console.log(torch.shine());",
            "console.log(torch.shine());",
            "console.log(torch.battery.charge);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "thermostat-has-sensor",
        type: "code",
        prompt:
          'A thermostat has a sensor. Write a class `Thermostat` whose constructor takes a `target` temperature and a `sensor`, and stores them as `this.target` and `this.sensor`. Its method `status()` asks the sensor for its latest reading and returns `"heating"` when the reading is below the target, otherwise `"idle"`. Do not extend `Sensor`.',
        mode: "console",
        starter: {
          "main.js": js(
            ...SENSOR,
            "",
            "// Write class Thermostat here.",
            "",
            "",
            ...THERMOSTAT_SCAFFOLD,
          ),
        },
        solution: {
          "main.js": js(
            ...SENSOR,
            "",
            "// Write class Thermostat here.",
            "class Thermostat {",
            "  constructor(target, sensor) {",
            "    this.target = target;",
            "    this.sensor = sensor;",
            "  }",
            "  status() {",
            '    return this.sensor.latest() < this.target ? "heating" : "idle";',
            "  }",
            "}",
            "",
            ...THERMOSTAT_SCAFFOLD,
          ),
        },
        wrongExample: {
          "main.js": js(
            ...SENSOR,
            "",
            "class Thermostat extends Sensor {",
            "  constructor(target, sensor) {",
            "    super(sensor.readings);",
            "    this.target = target;",
            "  }",
            "  status() {",
            '    return this.latest() < this.target ? "heating" : "idle";',
            "  }",
            "}",
            "",
            ...THERMOSTAT_SCAFFOLD,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "home.status",
            args: [],
            expected: "heating",
            message: "A thermostat whose sensor reads below the target should be heating.",
          },
          {
            type: "call",
            fn: "office.status",
            args: [],
            expected: "idle",
            message: "A thermostat whose sensor reads at or above the target should be idle.",
          },
          {
            type: "value",
            name: "home.sensor.readings",
            expected: [18, 19, 19.5],
            message:
              "Each thermostat should keep the sensor it was given as its `sensor` property.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "keyword", name: "extends" },
            message:
              "A thermostat has a sensor; it is not a kind of sensor, so it should not extend Sensor.",
          },
        ],
        hints: [
          "Store both values in the constructor. `status()` needs one reading from the sensor and one comparison.",
          "The thermostat delegates: `this.sensor.latest()` asks its part for the reading. See the section on has-a links and [object delegation](/reference/delegation).",
          'class Thermostat {\n  constructor(target, sensor) {\n    this.target = ______;\n    this.sensor = ______;\n  }\n  status() {\n    return this.______.latest() < this.______ ? "heating" : "idle";\n  }\n}',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "torch-delegates",
        type: "fix",
        prompt:
          "The torch should shine once, then report a flat battery. Instead it stops with `TypeError: this.use is not a function`. The torch has no `use` method of its own. Fix `shine()` so it asks the right object.",
        mode: "console",
        starter: {
          "main.js": js(
            ...BATTERY,
            "",
            ...torch("this.use"),
            "",
            "const torch = new Torch(new Battery(15));",
            "console.log(torch.shine());",
            "console.log(torch.shine());",
          ),
        },
        solution: {
          "main.js": js(
            ...BATTERY,
            "",
            ...torch("this.battery.use"),
            "",
            "const torch = new Torch(new Battery(15));",
            "console.log(torch.shine());",
            "console.log(torch.shine());",
          ),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Bright light\nFlat battery",
            message:
              "The torch should shine on the first try and report a flat battery on the second.",
          },
          {
            type: "value",
            name: "torch.battery.charge",
            expected: 5,
            message: "The battery inside the torch should lose 10 for the one time it shone.",
          },
        ],
        hints: [
          "Which object really has the `use` method?",
          "`this` inside `shine` is the torch. The battery is one of its properties, so the call has to go through that property. See the section on has-a links and [object delegation](/reference/delegation).",
          'return this._______.use(10) ? "Bright light" : "Flat battery";',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-mixins-and-strategies.mdx"),
      example: {
        files: {
          "main.js": js(
            ...STAMP,
            "",
            "const zigzag = {",
            "  draw(size) {",
            '    color("crimson");',
            "    turn(45);",
            "    for (let i = 0; i < 3; i++) {",
            "      move(size / 2);",
            "      turn(90);",
            "      move(size / 2);",
            "      turn(-90);",
            "    }",
            "    turn(-45);",
            "  },",
            "};",
            "",
            ...stampLoop("new Stamp(-120, 0, square), new Stamp(40, -60, zigzag, 80)"),
          ),
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "mix-a-rover",
        type: "blanks",
        prompt:
          "Build `rover` from a plain object and two mixins. Fill in the blanks so it gets both the beeping and the rolling methods, and the program prints `Rover says beep`, then `8`.",
        mode: "console",
        starter: { "main.js": rover(BEEP_METHOD, "{{fn}}", "{{part}}") },
        solution: { "main.js": rover(BEEP_METHOD, "assign", "canBeep") },
        blanks: [
          { id: "fn", answer: "assign" },
          { id: "part", answer: "canBeep" },
        ],
        wrongExample: { "main.js": rover(BEEP_ARROW, "assign", "canBeep") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Rover says beep\n8",
            message: "The console should show the rover's beep, then how far it has rolled.",
          },
          {
            type: "call",
            fn: "rover.beep",
            args: [],
            expected: "Rover says beep",
            message: "The rover's beep should use its own name.",
          },
        ],
        hints: [
          "Which `Object` function copies properties from several objects onto the first one? The second blank is the mixin that is not listed yet.",
          "`Object.assign(target, ...sources)` copies each source's methods onto the target and returns it. The copied methods use `this`, which is then the rover. See the section on mixins and [mixin](/reference/mixin).",
          'const rover = Object.______({ name: "Rover", position: 0 }, _______, canRoll);',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "later-wins",
        type: "predict",
        prompt:
          "Two mixins both have a `greet` method. Read the program and type the three lines it prints. Then run it to check.",
        mode: "console",
        starter: { "main.js": LATER_WINS },
        solution: { "main.js": LATER_WINS },
        answer: "*waves*\nPip waves\n3",
        wrongAnswer: "Hi, I am Pip\nPip waves\n3",
        hints: [
          "`Object.assign` copies the sources one after another, from left to right. What happens when the same name is copied twice?",
          "The later copy of `greet` replaces the earlier one. `Object.keys` counts the target's own properties: the name plus each different method name. See the section on mixins and [mixin](/reference/mixin).",
          "*_____*\nPip _____\n_",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "star-strategy",
        type: "code",
        prompt:
          'Write a new strategy object `star` with a `draw(size)` method. It sets the colour to `"gold"`, then draws five lines of length `size`, turning 144 degrees after each. Then add `new Stamp(60, -40, star, 100)` to the `stamps` array. The `Stamp` class should not change.',
        mode: "canvas",
        starter: {
          "main.js": js(
            ...STAMP,
            "",
            "// Write the star strategy here.",
            "",
            "",
            ...stampLoop("new Stamp(-150, -30, square)"),
          ),
        },
        solution: {
          "main.js": js(
            ...STAMP,
            "",
            "// Write the star strategy here.",
            ...star("144"),
            "",
            ...stampLoop("new Stamp(-150, -30, square), new Stamp(60, -40, star, 100)"),
          ),
        },
        wrongExample: {
          "main.js": js(
            ...STAMP,
            "",
            ...star("72"),
            "",
            ...stampLoop("new Stamp(-150, -30, square), new Stamp(60, -40, star, 100)"),
          ),
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "star", kind: "const" },
            message: "The star strategy should be an object stored in a const called star.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "goto", args: [60, -40] },
              { fn: "color", args: ["gold"] },
              { fn: "move", args: [100] },
            ],
            message: "The star should be stamped at its own position and drawn in gold.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            sequence: [
              { fn: "move", args: [100] },
              { fn: "turn", args: [144] },
              { fn: "move", args: [100] },
              { fn: "turn", args: [144] },
              { fn: "move", args: [100] },
              { fn: "turn", args: [144] },
              { fn: "move", args: [100] },
              { fn: "turn", args: [144] },
              { fn: "move", args: [100] },
              { fn: "turn", args: [144] },
            ],
            message:
              "The star should be five lines of the stamp's size, each followed by a turn of 144 degrees.",
          },
        ],
        hints: [
          "Copy the shape of `square`: an object with one `draw(size)` method that sets a colour and loops.",
          "The stamp calls `this.shape.draw(this.size)`, so any object with a `draw(size)` method works as its shape. Use `size`, not a fixed number, inside the loop. See the section on strategies and [strategy object](/reference/strategy-object).",
          "const star = {\n  draw(size) {\n    color(______);\n    for (let i = 0; i < _; i++) {\n      move(____);\n      turn(___);\n    }\n  },\n};",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "has-a-or-is-a",
        type: "choice",
        prompt: "Use the sentence test: does it sound right with **is a**, or with **has a**?",
        question: {
          id: "composition-has-a-or-is-a",
          prompt:
            "Which of these pairs are has-a links, best built with composition? Choose every one that is.",
          multi: true,
          options: [
            {
              id: "a",
              text: "A game character and its inventory",
              explanation:
                "Has a. A character holds an inventory as a part and asks it to add or drop items.",
            },
            {
              id: "b",
              text: "A square and a shape",
              explanation:
                "Is a. A square is a kind of shape, so extending a Shape class fits here.",
            },
            {
              id: "c",
              text: "A phone and its camera",
              explanation:
                "Has a. The phone delegates taking photos to its camera part, which could be swapped.",
            },
            {
              id: "d",
              text: "A student ticket and a ticket",
              explanation:
                "Is a. A student ticket is a ticket with one extra detail, which is what inheritance is for.",
            },
            {
              id: "e",
              text: "A thermostat and its sensor",
              explanation: "Has a. The thermostat keeps a sensor and asks it for readings.",
            },
          ],
          correct: ["a", "c", "e"],
        },
        hints: [
          'Say each pair as a sentence: "a square is a shape" or "a phone has a camera".',
          "Composition is for has-a links: the object keeps the other one as a property. Is-a links can use `extends`. See the section on has-a links and [composition](/reference/composition).",
          "Three of the five pairs are has-a links: the character, the phone and the ________.",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "composition-delegation",
      prompt: "In `shine() { return this.battery.use(10); }`, what is the torch doing?",
      options: [
        {
          id: "a",
          text: "Delegating: it hands the job to a part it holds",
          explanation: "Right. The torch asks its battery to do the work and passes on the answer.",
        },
        {
          id: "b",
          text: "Inheriting `use` from Battery",
          explanation:
            "No. Torch does not extend Battery; it calls a method on its battery property.",
        },
        {
          id: "c",
          text: "Overriding `use`",
          explanation: "No. Torch has no use method of its own; it calls the battery's.",
        },
        {
          id: "d",
          text: "Copying the battery",
          explanation: "No. this.battery is a reference to the one battery it was given.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "composition-assign-order",
      prompt: "What is `Object.assign({ size: 1 }, { size: 2 }, { size: 3 }).size`?",
      options: [
        {
          id: "a",
          text: "`3`",
          explanation: "Right. Sources are copied left to right, so the last size wins.",
        },
        {
          id: "b",
          text: "`1`",
          explanation: "No. The target's own size is overwritten by each source that has one.",
        },
        {
          id: "c",
          text: "`6`",
          explanation: "No. Object.assign copies values; it never adds them up.",
        },
        {
          id: "d",
          text: "`[1, 2, 3]`",
          explanation: "No. Each property keeps one value: the one copied last.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "composition-deep-trees",
      prompt: "Why does a `FlyingSwimmingRobot` class show a problem with inheritance?",
      options: [
        {
          id: "a",
          text: "A class can extend only one parent, so combining features means writing a new class for each mix",
          explanation:
            "Right. With composition the robot would just hold a wing part and a fin part.",
        },
        {
          id: "b",
          text: "Class names cannot be that long",
          explanation: "No. Long names are allowed; the problem is the growing number of classes.",
        },
        {
          id: "c",
          text: "Subclasses cannot have methods",
          explanation: "No. Subclasses can add and override methods freely.",
        },
        {
          id: "d",
          text: "Robots should never be classes",
          explanation:
            "No. A Robot class is fine; it is the tree of feature subclasses that hurts.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "composition-strategy",
      prompt:
        "A `Stamp` calls `this.shape.draw(this.size)`. Which object can be passed as its `shape`?",
      options: [
        {
          id: "a",
          text: "Any object that has a `draw(size)` method",
          explanation: "Right. The stamp only relies on that one method, so any such object works.",
        },
        {
          id: "b",
          text: "Only an object made by a subclass of Stamp",
          explanation:
            "No. The strategy is a separate object; it does not need to be a Stamp at all.",
        },
        {
          id: "c",
          text: "Only the `square` object",
          explanation: "No. That would defeat the point: strategies can be swapped.",
        },
        {
          id: "d",
          text: "A number giving the shape's size",
          explanation:
            "No. A number has no draw method, so this.shape.draw would throw a TypeError.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "composition-mixin-arrow",
      prompt:
        "A mixin's method is written `beep: () => this.name`. Why does it fail once mixed in?",
      options: [
        {
          id: "a",
          text: "An arrow function has no `this` of its own, so `this` is not the object it was copied onto",
          explanation:
            "Right. Use method shorthand, beep() { ... }, so this is the object it is called on.",
        },
        {
          id: "b",
          text: "`Object.assign` cannot copy functions",
          explanation: "No. It copies every property, functions included.",
        },
        {
          id: "c",
          text: "Mixins may only hold numbers and strings",
          explanation: "No. Mixins are mostly methods.",
        },
        {
          id: "d",
          text: "The method needs the `static` keyword",
          explanation: "No. static belongs in class bodies, and this method is on a plain object.",
        },
      ],
      correct: ["a"],
    },
  ],
});
