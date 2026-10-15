import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * canvas mode with hoist/grid. main.js keeps its title, the grid import, the grid size and the
 * plan locked (lines 1-21); learners write everything below. Nothing is random or timed, so no
 * seed or fake clock is needed: every picture follows from the ages the code gives the plants.
 *
 * Stages: age 0 is a seed (sienna); below `daysToGrow` a sprout (yellowgreen); after that grown
 * (forestgreen, or orange for a carrot). Lettuce (plain Plant) takes 4 days, carrots 3 and
 * sunflowers 6; a grown sunflower also colours a stem and a gold flower above its cell.
 *
 * Hand-made garden (steps 1-4): row 7 holds plants aged 0, 2, 5 and 3 (the bought seedling),
 * row 5 carrots aged 0, 2, 3 and row 3 sunflowers aged 6 and 2. After two garden days, 5 and
 * then 6 of the 9 plants are ready. The plan (steps 5-6) holds 11 plants; after days 1 to 5,
 * 0, 0, 4, 8 and 8 are ready.
 */
const header = [{ file: "main.js", fromLine: 1, toLine: 21 }];

/** Letters for `gridHasPattern`; `.` is an empty cell. */
const LEGEND = { S: "sienna", Y: "yellowgreen", G: "forestgreen", O: "orange", D: "gold" };
const EMPTY = "............";

/** A helperCalls check: the grid ends up looking like `rows` (row 0 first). */
const gridShows = (rows: string[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/grid" as const,
  predicate: "gridHasPattern",
  args: [rows, LEGEND],
  message,
});

/** Rows 0 to 6 left free ("" checks nothing), then row 7. */
const bottomRow = (row7: string) => ["", "", "", "", "", "", "", row7];

const HAND_MADE_TWO_DAYS = [
  EMPTY,
  ".D..........",
  ".G..........",
  ".G...Y......",
  EMPTY,
  ".Y..O..O....",
  EMPTY,
  ".Y..G..G..G.",
];
const PLAN_DAY_5 = [
  EMPTY,
  EMPTY,
  EMPTY,
  ".Y...Y...Y..",
  EMPTY,
  ".O..O..O..O.",
  EMPTY,
  ".G..G..G..G.",
];
const PLAN_DAY_3 = [
  EMPTY,
  EMPTY,
  EMPTY,
  ".Y...Y...Y..",
  EMPTY,
  ".O..O..O..O.",
  EMPTY,
  ".Y..Y..Y..Y.",
];

const value = (name: string, expected: unknown, message: string) => ({
  type: "value" as const,
  name,
  expected,
  message,
});

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

const declaresClass = (name: string, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "declaration" as const, name, kind: "class" as const },
  message,
});

const usesKeyword = (name: string, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "keyword" as const, name },
  message,
});

const prints = (expected: string, message: string) => ({
  type: "output" as const,
  mode: "contains" as const,
  expected,
  message,
});

export default defineProject({
  slug: "garden-plot",
  track: "objects-and-classes",
  title: "Garden plot",
  pitch:
    "Plan a community vegetable garden and watch it grow on a grid, one day at a time. Every plant is an object made from your Plant class, with getters that work out its stage and colour from its age and a setter that refuses an impossible age. Carrots and sunflowers extend Plant and change just what makes them different, a Garden object holds the plants, makes the days pass and reports what is ready, static factories turn a text plan into plants, and a diary of frozen pages lets you look back at any day.",
  minutes: 180,
  access: "pro",
  concepts: [
    "classes",
    "methods",
    "getters",
    "setters",
    "inheritance",
    "super",
    "composition",
    "this",
    "private-fields",
    "static-methods",
    "immutability",
  ],
  prerequisites: [
    "objects-and-classes/this",
    "objects-and-classes/prototypes",
    "objects-and-classes/classes",
    "objects-and-classes/methods-getters-setters",
    "objects-and-classes/inheritance",
    "objects-and-classes/private-and-static",
    "objects-and-classes/composition",
    "objects-and-classes/immutability",
    "decisions-and-loops/nested-loops",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/destructuring-and-spread",
  ],
  mode: "canvas",
  helpers: ["hoist/grid"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a vegetable garden where every plant is an object.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Classes, getters and setters, inheritance, composition, privacy and freezing.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished garden and leaf through its diary.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "blueprints",
      title: "Blueprints",
      summary: "A class, its constructor and its methods; methods live on the prototype.",
      kind: "concept",
      body: mdx("steps/04-blueprints.mdx"),
      example: { files: files("examples/blueprints"), mode: "canvas" },
    },
    {
      id: "first-seeds",
      title: "The first seeds",
      summary: "Write the Plant class and sow three seeds in the bottom row.",
      kind: "practice",
      body: mdx("steps/05-first-seeds.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "plant-class",
          text: "Write a class `Plant` whose constructor stores `x` and `y` and sets `age` to 0, with a method `draw()` that colours the plant's cell `sienna`. Make `plants`, an array of plants at (1, 7), (4, 7) and (7, 7), and draw each one.",
          checks: [
            declaresClass("Plant", "Declare a class called `Plant`."),
            value(
              "plants.length",
              3,
              "`plants` should be an array of three plants.",
            ),
            value(
              "plants[0]",
              { x: 1, y: 7, age: 0 },
              "The first plant should stand at (1, 7) with an age of 0, and hold only `x`, `y` and `age`.",
            ),
            value("plants[2].x", 7, "The third plant should stand in column 7."),
            gridShows(
              [EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, ".S..S..S...."],
              "Each plant should colour its own cell sienna, so the bottom row shows three seeds and nothing else is coloured.",
            ),
          ],
          hints: [
            "The constructor has three lines that store values on `this`. `draw` is one `setCell` call with the plant's own `x` and `y`. A `for...of` loop calls `draw()` on each plant.",
            "Inside a [constructor](/reference/constructor) and inside a [method](/reference/method), [this](/reference/this) is the plant itself. `new Plant(1, 7)` makes one [instance](/reference/instance). See the Blueprints step and the [classes and constructors](/lessons/objects-and-classes/classes) lesson.",
            'class Plant {\n  constructor(x, y) {\n    this.x = _;\n    this.y = _;\n    this.age = _;\n  }\n\n  draw() {\n    setCell(this._, this._, "______");\n  }\n}\n\nconst plants = [new Plant(1, 7), new _____(4, 7), new Plant(_, _)];\n\nfor (const plant of plants) {\n  plant.____();\n}',
          ],
        },
        {
          id: "grow-and-describe",
          text: "Add `grow(days)`, which adds `days` to `age` and uses 1 when `days` is left out, and `describe()`, which returns text such as `Plant at (4, 7), age 2`. Call `grow()` twice on the second plant and `grow(5)` on the third, then log `describe()` for every plant in the loop.",
          checks: [
            value(
              "plants[1].age",
              2,
              "Two calls of `grow()` with no argument should make the second plant 2 days old.",
            ),
            value("plants[2].age", 5, "`grow(5)` should make the third plant 5 days old."),
            call(
              "plants.2.describe",
              [],
              "Plant at (7, 7), age 5",
              "`describe()` should give the plant's cell and age, worded like the example in the task.",
            ),
            {
              type: "output",
              mode: "equals",
              expected: "Plant at (1, 7), age 0\nPlant at (4, 7), age 2\nPlant at (7, 7), age 5",
              message: "The console should show one `describe()` line for each plant, in order.",
            },
          ],
          hints: [
            "`grow` is one line with `+=`, and its parameter has a default value. `describe` returns a template literal built from `this`.",
            "A [default parameter](/reference/default-parameter) such as `days = 1` is used when the call leaves the argument out. A [template literal](/reference/template-literal) fills in `${...}` gaps.",
            "  grow(days = _) {\n    this.age += ____;\n  }\n\n  describe() {\n    return `Plant at (${this.x}, ${this._}), age ${this.___}`;\n  }\n\nplants[1].grow();\nplants[1].grow();\nplants[2].grow(_);\n\n// in the loop:\nconsole.log(plant.________());",
          ],
        },
      ],
      filesAfter: files("after/first-seeds"),
    },
    {
      id: "getters-and-setters",
      title: "Getters and setters",
      summary: "Work a property out when it is read, and check a value when it is set.",
      kind: "concept",
      body: mdx("steps/06-getters-and-setters.mdx"),
      example: { files: files("examples/getters-and-setters"), mode: "console" },
    },
    {
      id: "growing-up",
      title: "Growing up",
      summary: "Show each plant's stage in its colour, and refuse an impossible age.",
      kind: "practice",
      body: mdx("steps/07-growing-up.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "stage-and-colour",
          text: "Add a getter `stage` that returns `seed` at age 0, `sprout` below age 4 and `grown` after that, and a getter `colour` that gives `sienna`, `yellowgreen` or `forestgreen` for those stages. Make `draw` use `this.colour`.",
          checks: [
            gridShows(
              bottomRow(".S..Y..G"),
              "Each plant should be drawn in the colour of its stage: a sienna seed, a yellowgreen sprout and a forestgreen grown plant.",
            ),
            usesKeyword(
              "get",
              "Work `stage` and `colour` out in getters: methods with `get` in front of them.",
            ),
          ],
          hints: [
            "Each getter is a few `if`s with early returns. `colour` reads `this.stage`, and `draw` passes `this.colour` to `setCell`.",
            "A [getter](/reference/getter) is read without brackets, `this.stage`, and runs every time, so it always matches the age. See the Getters and setters step and the [methods, getters and setters](/lessons/objects-and-classes/methods-getters-setters) lesson.",
            '  get stage() {\n    if (this.age === _) {\n      return "seed";\n    }\n    if (this.age < _) {\n      return "______";\n    }\n    return "grown";\n  }\n\n  get colour() {\n    if (this.stage === "____") {\n      return "sienna";\n    }\n    if (this.stage === "sprout") {\n      return "___________";\n    }\n    return "forestgreen";\n  }\n\n  draw() {\n    setCell(this.x, this.y, this.______);\n  }',
          ],
        },
        {
          id: "age-setter",
          text: "Add a getter and a setter called `age` that keep the number in `_age`; the setter throws a `RangeError` with the message `Age cannot be below 0.` for a negative number. Add a fourth plant at (10, 7) and set its `age` to 3. Then set its age to -1 inside `try...catch` and log the error's message.",
          checks: [
            value(
              "plants[3]._age",
              3,
              "The setter should keep the age in `_age`, and the getter should read it from there.",
            ),
            prints(
              "Age cannot be below 0.",
              "Setting an age of -1 should throw a RangeError with the message from the task, and the `catch` should log that message.",
            ),
            gridShows(
              bottomRow(".S..Y..G..Y."),
              "The bought seedling at (10, 7) should show as a sprout, and it should keep its age of 3 after the refused -1.",
            ),
            usesKeyword("set", "Check the age in a setter: a method with `set` in front of it."),
          ],
          hints: [
            "The getter returns `this._age`; the setter throws for a negative number and otherwise stores it in `this._age`. The constructor and `grow` already assign `this.age`, so they use the setter without changes.",
            "A [setter](/reference/setter) runs on every assignment. Store the value under another name, or the setter would call itself forever. A [RangeError](/reference/range-error) says a value is outside what is allowed. See the Getters and setters step.",
            '  get age() {\n    return this.____;\n  }\n\n  set age(days) {\n    if (days < _) {\n      throw new __________("Age cannot be below 0.");\n    }\n    this._age = ____;\n  }\n\n// a fourth plant in the array, then:\nplants[3].age = _;\n\ntry {\n  plants[3].age = -1;\n} catch (error) {\n  console.log(error._______);\n}',
          ],
        },
      ],
      filesAfter: files("after/growing-up"),
    },
    {
      id: "a-family-of-classes",
      title: "A family of classes",
      summary: "Extend a class, override what differs, and reach the parent with super.",
      kind: "concept",
      body: mdx("steps/08-a-family-of-classes.mdx"),
      example: { files: files("examples/a-family-of-classes"), mode: "canvas" },
    },
    {
      id: "kinds-of-plant",
      title: "Kinds of plant",
      summary: "Carrots and sunflowers extend Plant, each changing just what is different.",
      kind: "practice",
      body: mdx("steps/09-kinds-of-plant.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "carrots",
          text: "Give `Plant`'s constructor a third parameter `daysToGrow`, default 4, stored on the plant and used by `stage`. Write `Carrot extends Plant`: its constructor calls `super(x, y, 3)`, and its `colour` getter returns `orange` when grown and `super.colour` otherwise. Add carrots at (1, 5), (4, 5) and (7, 5), grown 0, 2 and 3 days, to the end of `plants`.",
          checks: [
            declaresClass("Carrot", "Declare a class called `Carrot`."),
            usesKeyword("extends", "`Carrot` should extend `Plant`, so it gets everything a plant has."),
            value("plants[0].daysToGrow", 4, "A plant made without `daysToGrow` should take 4 days to grow."),
            value("plants[4].daysToGrow", 3, "A carrot should take 3 days to grow: pass 3 up with `super`."),
            gridShows(
              ["", "", "", "", "", ".S..Y..O...."],
              "Row 5 should show the three carrots: a seed, a sprout and an orange grown carrot.",
            ),
          ],
          hints: [
            "Add the parameter to the constructor and use `this.daysToGrow` instead of 4 in `stage`. `Carrot` needs only a constructor and one getter. Use spread to push the carrots onto `plants`.",
            "`super(...)` runs the parent's [constructor](/reference/constructor), and `super.colour` reads the parent's getter: see [super](/reference/super-keyword) and [method overriding](/reference/method-overriding). The A family of classes step shows both.",
            'class Carrot extends _____ {\n  constructor(x, y) {\n    _____(x, y, 3);\n  }\n\n  get colour() {\n    if (this.stage === "grown") {\n      return "______";\n    }\n    return _____.colour;\n  }\n}\n\nconst carrots = [new Carrot(1, 5), new Carrot(4, 5), new Carrot(7, 5)];\ncarrots[1].grow(_);\ncarrots[2].grow(_);\nplants.push(...carrots);',
          ],
        },
        {
          id: "sunflowers",
          text: "Write `Sunflower extends Plant`, which takes 6 days to grow. Override `draw()`: call `super.draw()`, and when the sunflower is grown also colour the cell above it `forestgreen` and the cell above that `gold`. Add sunflowers at (1, 3) and (5, 3), grown 6 and 2 days, to `plants`.",
          checks: [
            declaresClass("Sunflower", "Declare a class called `Sunflower`."),
            value("plants[7].daysToGrow", 6, "A sunflower should take 6 days to grow."),
            gridShows(
              [EMPTY, ".D..........", ".G..........", ".G...Y......"],
              "The grown sunflower at (1, 3) should stand three cells tall, with a forestgreen stem and a gold flower on top. The young one at (5, 3) should be a single sprout.",
            ),
          ],
          hints: [
            "`Sunflower` has a constructor like `Carrot`'s and a `draw` that calls `super.draw()` first. Rows go down as `y` grows, so the cells above are `this.y - 1` and `this.y - 2`.",
            "Overriding `draw` replaces it for sunflowers only; `super.draw()` still runs the [method](/reference/method) from `Plant`. This is [inheritance](/reference/inheritance). See the [inheritance and super](/lessons/objects-and-classes/inheritance) lesson.",
            'class Sunflower extends Plant {\n  constructor(x, y) {\n    super(x, y, _);\n  }\n\n  draw() {\n    _____.draw();\n    if (this.stage === "_____") {\n      setCell(this.x, this.y - 1, "forestgreen");\n      setCell(this.x, this.y - _, "____");\n    }\n  }\n}\n\nconst sunflowers = [new Sunflower(1, 3), new Sunflower(5, 3)];\nsunflowers[0].grow(_);\nsunflowers[1].grow(_);',
          ],
        },
      ],
      filesAfter: files("after/kinds-of-plant"),
    },
    {
      id: "objects-inside-objects",
      title: "Objects inside objects",
      summary: "An object that has others, and what this means inside its callbacks.",
      kind: "concept",
      body: mdx("steps/10-objects-inside-objects.mdx"),
      example: { files: files("examples/objects-inside-objects"), mode: "console" },
    },
    {
      id: "the-garden",
      title: "The garden",
      summary: "A Garden holds the plants, makes the days pass and reports what is ready.",
      kind: "practice",
      body: mdx("steps/11-the-garden.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "garden-class",
          text: "Write a class `Garden` whose constructor sets `plants` to `[]` and `day` to 0, with `add(plant)`, `nextDay()` (add 1 to `day` and grow every plant) and `draw()` (clear the grid, then draw every plant). Instead of the drawing loop, make `garden`, add every plant to it, let two days pass and draw it.",
          checks: [
            declaresClass("Garden", "Declare a class called `Garden`."),
            value("garden.plants.length", 9, "Every plant from `plants` should be in the garden."),
            value("garden.day", 2, "Two calls of `nextDay()` should bring the garden to day 2."),
            value(
              "garden.plants[0]._age",
              2,
              "`nextDay()` should grow every plant by one day, so the first plant is 2 days old.",
            ),
            {
              type: "helperCalls",
              helper: "hoist/grid",
              countOf: "clear",
              min: 1,
              message: "`draw()` should empty the grid with `clear()` before drawing the plants.",
            },
            gridShows(
              HAND_MADE_TWO_DAYS,
              "After two days, every plant should be drawn two days older: the first sunflower in bloom, two orange carrots and three grown plants in the bottom row.",
            ),
          ],
          hints: [
            "Each method is one to three lines. Use `this.plants.forEach` with an arrow function in `nextDay` and `draw`. At the bottom, a `for...of` loop adds the plants and a counting loop calls `nextDay()` twice.",
            "The garden **has** plants: that is [composition](/reference/composition). An arrow callback keeps the method's [this](/reference/this), the garden. See the Objects inside objects step and the [composition over inheritance](/lessons/objects-and-classes/composition) lesson.",
            "class Garden {\n  constructor() {\n    this.plants = __;\n    this.day = _;\n  }\n\n  add(plant) {\n    this.plants.____(plant);\n  }\n\n  nextDay() {\n    this.day += 1;\n    this.plants.forEach((plant) => plant.____());\n  }\n\n  draw() {\n    _____();\n    this.plants.forEach((plant) => plant.____());\n  }\n}\n\nconst garden = new Garden();\nfor (const plant of plants) {\n  garden.___(plant);\n}\nfor (let day = 1; day <= 2; day++) {\n  garden._______();\n}\ngarden.draw();",
          ],
        },
        {
          id: "daily-report",
          text: "Add a getter `ready` that counts the grown plants, and a method `report()` that returns text such as `Day 2: 6 of 9 plants ready`. Log `garden.report()` straight after each `nextDay()`.",
          checks: [
            call(
              "garden.report",
              [],
              "Day 2: 6 of 9 plants ready",
              "`report()` should give the day, the number of grown plants and the number of plants, worded like the example in the task.",
            ),
            prints(
              "Day 1: 5 of 9 plants ready\nDay 2: 6 of 9 plants ready",
              "The console should show the report after each day, one line per day.",
            ),
          ],
          hints: [
            "`ready` is one line with `filter` and `length`. `report` reads `this.day`, `this.ready` and `this.plants.length`.",
            "Inside a getter, `this` is the garden, so `this.ready` runs the [getter](/reference/getter). [filter](/reference/array-filter) keeps the items whose callback returns `true`.",
            'get ready() {\n  return this.plants.______((plant) => plant.stage === "_____").______;\n}\n\nreport() {\n  return `Day ${this.___}: ${this._____} of ${this.plants.length} plants ready`;\n}\n\n// in the loop, after nextDay():\nconsole.log(garden.______());',
          ],
        },
      ],
      filesAfter: files("after/the-garden"),
    },
    {
      id: "rules-and-factories",
      title: "Rules and factories",
      summary: "Private fields keep data in; static factory methods build objects for you.",
      kind: "concept",
      body: mdx("steps/12-rules-and-factories.mdx"),
      example: { files: files("examples/rules-and-factories"), mode: "console" },
    },
    {
      id: "from-the-plan",
      title: "From the plan",
      summary: "Plant the whole garden from the text plan, and fence its list off.",
      kind: "practice",
      body: mdx("steps/13-from-the-plan.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "plant-the-plan",
          text: "Add `static fromLetter(letter, x, y)` to `Plant` (a `Plant` for `l`, a `Carrot` for `c`, a `Sunflower` for `s`, otherwise `null`) and `static fromPlan(plan)` to `Garden`, which returns a garden with a plant for every letter of the plan. Replace the hand-made plants: make `garden` from `PLAN`, let five days pass with a report after each, and draw it.",
          checks: [
            call(
              "Plant.fromLetter",
              [".", 0, 0],
              null,
              "`Plant.fromLetter` should return `null` for bare soil.",
            ),
            call(
              "Plant.fromLetter",
              ["c", 1, 5],
              { x: 1, y: 5, daysToGrow: 3, _age: 0 },
              '`Plant.fromLetter("c", 1, 5)` should return a new carrot at (1, 5), which takes 3 days to grow.',
            ),
            call(
              "Plant.fromLetter",
              ["s", 5, 3],
              { x: 5, y: 3, daysToGrow: 6, _age: 0 },
              '`Plant.fromLetter("s", 5, 3)` should return a new sunflower at (5, 3), which takes 6 days to grow.',
            ),
            call(
              "garden.report",
              [],
              "Day 5: 8 of 11 plants ready",
              "The garden made from the plan should hold all 11 plants, five days old.",
            ),
            prints(
              "Day 4: 8 of 11 plants ready\nDay 5: 8 of 11 plants ready",
              "The console should report each of the five days.",
            ),
            gridShows(
              PLAN_DAY_5,
              "After five days, the grid should show the whole plan: young sunflowers, orange carrots and grown lettuce.",
            ),
            usesKeyword("static", "Make `fromLetter` and `fromPlan` static, so they are called on the class."),
          ],
          hints: [
            "`fromLetter` is three `if`s and a `return null`. `fromPlan` makes `new Garden()`, loops `y` over the rows and `x` over the letters of each row, and adds every plant that is not `null`.",
            "A [static method](/reference/static-method) is called on the class, `Garden.fromPlan(PLAN)`. One that builds and returns objects is a [factory method](/reference/factory-method). `plan[y][x]` is one letter. See the Rules and factories step.",
            'static fromLetter(letter, x, y) {\n  if (letter === "l") {\n    return new _____(x, y);\n  }\n  // ... "c" and "s"\n  return ____;\n}\n\nstatic fromPlan(plan) {\n  const garden = new Garden();\n  for (let y = 0; y < plan.length; y++) {\n    for (let x = 0; x < plan[y].______; x++) {\n      const plant = Plant.__________(plan[y][x], x, y);\n      if (plant !== null) {\n        garden.add(_____);\n      }\n    }\n  }\n  return ______;\n}\n\nconst garden = Garden.________(PLAN);',
          ],
        },
        {
          id: "fence-the-garden",
          text: "Keep the garden's list in a private field `#plants` and add a getter `plants` that returns a copy. Make `add` throw a `RangeError` such as `There is already a plant at (1, 5).` when the cell is taken. At the bottom, add a carrot at (1, 5) inside `try...catch` and log the message, then push a carrot onto `garden.plants` and log `Plants in the garden: ` with `garden.plants.length`.",
          checks: [
            prints(
              "There is already a plant at (1, 5).",
              "Adding a second plant on a taken cell should throw a RangeError with the message from the task, and the `catch` should log it.",
            ),
            prints(
              "Plants in the garden: 11",
              "Pushing onto `garden.plants` should only change a copy, so the garden still holds 11 plants.",
            ),
            usesKeyword("#private", "Keep the list in a private field whose name starts with `#`."),
          ],
          hints: [
            "Declare `#plants = [];` at the top of the class body and use `this.#plants` in every method. The getter returns `[...this.#plants]`. In `add`, use `some` to look for a plant with the same `x` and `y`.",
            "A [private field](/reference/private-field) can only be used inside its class. A getter that returns a [shallow copy](/reference/shallow-copy) lets others look without touching. See the [private fields and statics](/lessons/objects-and-classes/private-and-static) lesson.",
            "class Garden {\n  ________ = [];\n\n  get plants() {\n    return [...this.#plants];\n  }\n\n  add(plant) {\n    const taken = this.#plants.____((other) => other.x === plant.x && other.y === plant._);\n    if (taken) {\n      throw new RangeError(`There is already a plant at (${plant.x}, ${plant.y}).`);\n    }\n    this.#plants.push(plant);\n  }\n  // ... use this.#plants in the other methods\n}",
          ],
        },
      ],
      filesAfter: files("after/from-the-plan"),
    },
    {
      id: "pages-that-stay-put",
      title: "Pages that stay put",
      summary: "Keep a copy of the values, not the object, and freeze it.",
      kind: "concept",
      body: mdx("steps/14-pages-that-stay-put.mdx"),
      example: { files: files("examples/pages-that-stay-put"), mode: "console" },
    },
    {
      id: "garden-diary",
      title: "A garden diary",
      summary: "Keep a frozen page for every day, and draw any day from the diary.",
      kind: "practice",
      body: mdx("steps/15-garden-diary.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "diary-pages",
          text: "Add `snapshot()` to `Garden`, which returns a frozen array of frozen `{ x, y, colour }` objects, one per plant. Write `drawPage(page)`, which clears the grid and colours each cell on the page. Push a snapshot onto a `diary` array after each day, and draw the page for day `SHOW_DAY` (3) instead of the garden.",
          checks: [
            value("diary.length", 5, "The diary should have one page for each of the five days."),
            value(
              "diary[2][0]",
              { x: 1, y: 3, colour: "yellowgreen" },
              "Each page should hold plain objects with only `x`, `y` and `colour`, such as the young sunflower at (1, 3) on day 3.",
            ),
            value(
              "diary[0][3].colour",
              "yellowgreen",
              "The page for day 1 should still show the carrot at (1, 5) as it was on day 1. Copy the values onto the page; do not keep the plant itself.",
            ),
            value(
              "diary[4][3].colour",
              "orange",
              "The page for day 5 should show the carrot as it was on day 5.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "methodCall", name: "freeze", object: "Object" },
              message: "Freeze each page with `Object.freeze`, so nothing can change it later.",
            },
            gridShows(
              PLAN_DAY_3,
              "The grid should show the diary page for day 3: orange carrots, and lettuce and sunflowers still sprouting.",
            ),
          ],
          hints: [
            "`snapshot` maps each plant to a new frozen object and freezes the array. `drawPage` is `clear()` and a loop of `setCell`. Day 3 is at index 2.",
            "A copy of the values cannot change when the plant grows, but the plant itself would: see [reference](/reference/reference) and [Object.freeze](/reference/object-freeze). See the Pages that stay put step and the [immutability and copying](/lessons/objects-and-classes/immutability) lesson.",
            "snapshot() {\n  const page = this.#plants.___((plant) =>\n    Object.______({ x: plant.x, y: plant.y, colour: plant.______ }),\n  );\n  return Object.freeze(____);\n}\n\nfunction drawPage(page) {\n  _____();\n  for (const cell of page) {\n    setCell(cell.x, cell.y, cell.______);\n  }\n}\n\nconst diary = [];\nconst SHOW_DAY = 3;\n// in the loop, after nextDay():\ndiary.push(garden.________());\n// after the loop:\ndrawPage(diary[SHOW_DAY - _]);",
          ],
        },
      ],
      filesAfter: files("after/garden-diary"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Classes, getters, setters, inheritance, composition, privacy and frozen copies.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your garden further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a Pumpkin class with its own letter in the plan; a grown pumpkin spreads into the cell to its right, and add refuses it when that cell is taken.",
    "Give every plant a cells() method that lists all the cells it covers, so the diary pages also keep a sunflower's stem and flower.",
    "Add harvest() to Garden, which takes out every grown plant and returns them, and count the harvest in the report.",
  ],
});
