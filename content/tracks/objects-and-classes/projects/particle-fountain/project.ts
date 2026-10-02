import { defineProject, files, mdx } from "@/lib/content/define";

/** index.html is given whole; main.js keeps its title, rules and page elements (lines 1-15). */
const locked = [
  { file: "index.html", fromLine: 1, toLine: 29 },
  { file: "main.js", fromLine: 1, toLine: 15 },
];

/**
 * Determinism. `seed` fixes Math.random, but no check depends on a random value: drop counts
 * depend only on DROPS_PER_FRAME and DROP_LIFE, and sparks always start with vy = -3. With
 * `fakeClock`, animation frames fire every 16 ms only inside `wait` events (none fire while the
 * page first loads), so `wait(160)` is exactly 10 frames, `wait(800)` 50 and `wait(1600)` 100.
 * Each frame the fountain spawns, then moves every particle, then drops the dead ones.
 *   - after 10 frames: 20 drops; sparks born in frames 5 and 10.
 *   - the frame-5 spark has moved 6 times: y = 380 - 3 - 2.875 - ... - 2.375 = 363.875.
 *   - after 50 frames: sparks born in frames 25..50 are alive (6); 100 drops.
 *   - after 100 frames: drops born in frames 42..100 are alive (118).
 * The preview runs on the real clock, so it animates; checks only ever see the fake one.
 */
const SEED = 7;

type UserAction = { type: "click"; selector: string } | { type: "wait"; ms: number };

const wait = (ms: number): UserAction => ({ type: "wait", ms });
const click = (selector: string): UserAction => ({ type: "click", selector });
const FRAMES_10 = wait(160);

/** A dom check on `selector` after `events`. */
const dom = (
  selector: string,
  assertion:
    | { text: string; textMatch?: "matches" }
    | { class: string }
    | { exists: boolean }
    | { count: number }
    | { style: { property: string; value: string } },
  message: string,
  events: UserAction[] = [],
) => ({
  type: "dom" as const,
  selector,
  ...assertion,
  ...(events.length > 0 ? { events } : {}),
  message,
});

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

/** A structure check: a class called `name` is declared. */
const declaresClass = (name: string, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "declaration" as const, name, kind: "class" as const },
  file: "main.js",
  message,
});

/** A structure check: `keyword` appears in main.js (inside the function `within`, if given). */
const usesKeyword = (keyword: string, message: string, within?: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "keyword" as const, name: keyword },
  file: "main.js",
  ...(within ? { within } : {}),
  message,
});

const DROP = "#stage .particle";

export default defineProject({
  slug: "particle-fountain",
  track: "objects-and-classes",
  title: "Particle fountain",
  pitch:
    "Build a fountain that throws up a stream of water drops and golden sparks, sixty times a second. Every drop is an object made from your Particle class, with a position, a speed, a lifetime and a colour, and a method that moves it one frame. A Fountain object creates new drops, moves them all and clears away the dead ones, and a Spark class inherits everything from Particle but floats and fades in its own way. A render function turns the objects into dots on the page, and a button pauses and resumes the whole show.",
  minutes: 180,
  access: "pro",
  concepts: [
    "classes",
    "methods",
    "getters",
    "inheritance",
    "super",
    "method-overriding",
    "instanceof",
    "composition",
    "request-animation-frame",
  ],
  prerequisites: [
    "objects-and-classes/classes",
    "objects-and-classes/methods-getters-setters",
    "objects-and-classes/inheritance",
    "objects-and-classes/composition",
    "objects-and-classes/prototypes",
    "the-dom/creating-and-removing",
    "the-dom/timers-and-animation",
    "the-dom/rendering-from-state",
    "arrays-and-objects/map-filter-find",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  seed: SEED,
  fakeClock: true,
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: an animated fountain where every drop is an object.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Classes that move, an object that manages others, and inheritance.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Watch the finished fountain, then pause and resume it.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "a-dot-from-an-object",
      title: "A dot from an object",
      summary: "Keep a position in an object, and draw it as a dot placed with left and top.",
      kind: "concept",
      body: mdx("steps/04-a-dot-from-an-object.mdx"),
      example: { files: files("examples/a-dot-from-an-object"), mode: "dom" },
    },
    {
      id: "one-drop",
      title: "One drop",
      summary: "Write the Particle class and draw one drop on the stage.",
      kind: "practice",
      body: mdx("steps/05-one-drop.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "particle-class",
          text: "Write a class `Particle` whose constructor takes `x`, `y`, `vx`, `vy`, `life` and `color` and stores each one on `this`. Create `drop` as a particle at (200, 380) with `vx` 1, `vy` -5, `DROP_LIFE` and `DROP_COLOR`, and show `Drop at 200, 380` in `#status`, built from the drop's own `x` and `y`.",
          checks: [
            declaresClass("Particle", "Declare a class called `Particle`."),
            value(
              "drop",
              { x: 200, y: 380, vx: 1, vy: -5, life: 60, color: "#7dd3fc" },
              "`drop` should be a particle with the position, speeds, life and colour from the task, and no other properties.",
            ),
            dom(
              "#status",
              { text: "Drop at 200, 380" },
              "The status line should show where the drop is, worded like the example in the task.",
            ),
          ],
          hints: [
            "Six parameters, six lines in the constructor. Then one `new Particle(...)` with the values in the same order.",
            "Inside a [constructor](/reference/constructor), [this](/reference/this) is the new object, so `this.vx = vx;` stores the speed on it. Use the constants `DROP_LIFE` and `DROP_COLOR` rather than their values. See [Classes and constructors](/lessons/objects-and-classes/classes).",
            "class Particle {\n  constructor(x, y, vx, vy, life, color) {\n    this.x = _;\n    this.y = _;\n    this.vx = __;\n    this.vy = __;\n    this.life = ____;\n    this.color = _____;\n  }\n}\n\nconst drop = new Particle(___, ___, _, __, DROP_LIFE, DROP_COLOR);\nstatusLine.textContent = `Drop at ${drop._}, ${drop._}`;",
          ],
        },
        {
          id: "draw-the-drop",
          text: "Write `render(particles)`. It empties `#stage`, then adds one `div` with the class `particle` for each particle, with `style.left` and `style.top` set to its `x` and `y` in pixels and `style.background` set to its colour. Call `render([drop])`.",
          checks: [
            dom(DROP, { count: 1 }, "The stage should hold one `.particle` for the one drop."),
            dom(
              DROP,
              { style: { property: "left", value: "200px" } },
              "The dot's `left` should be the drop's `x`, in pixels.",
            ),
            dom(
              DROP,
              { style: { property: "top", value: "380px" } },
              "The dot's `top` should be the drop's `y`, in pixels.",
            ),
            dom(
              DROP,
              { style: { property: "background-color", value: "rgb(125, 211, 252)" } },
              "The dot should be painted in the drop's own colour.",
            ),
          ],
          hints: [
            "Loop over the array you are given. For each particle, create a div, set its class and three styles, and append it to the stage.",
            "[createElement](/reference/create-element) makes the div and `append` adds it to the page. An [inline style](/reference/inline-style) needs a unit, so build the text with a [template literal](/reference/template-literal) that puts `px` after the number. See the A dot from an object step.",
            'function render(particles) {\n  stage.innerHTML = "";\n  particles.forEach((particle) => {\n    const dot = document.createElement("___");\n    dot.className = "________";\n    dot.style.left = `${particle._}px`;\n    dot.style.top = `${particle._}px`;\n    dot.style.background = particle._____;\n    stage.______(dot);\n  });\n}\n\nrender([____]);',
          ],
        },
      ],
      filesAfter: files("after/one-drop"),
    },
    {
      id: "a-ball-that-moves",
      title: "A ball that moves",
      summary: "An update method moves an object one frame; an animation frame loop repeats it.",
      kind: "concept",
      body: mdx("steps/06-a-ball-that-moves.mdx"),
      example: { files: files("examples/a-ball-that-moves"), mode: "dom" },
    },
    {
      id: "drop-in-motion",
      title: "The drop in motion",
      summary: "Give Particle an update method, then animate the drop frame by frame.",
      kind: "practice",
      body: mdx("steps/07-drop-in-motion.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "update-method",
          text: "Give `Particle` an `update()` method that adds `vx` to `x` and `vy` to `y`, then adds `GRAVITY` to `vy` and takes 1 off `life`. Call `drop.update()` three times, before the status line and the `render` call.",
          checks: [
            value(
              "drop.x",
              203,
              "After three updates the drop should have moved 3 pixels to the right.",
            ),
            value(
              "drop.y",
              365.75,
              "After three updates the drop should have risen, a little less each time because gravity slows it.",
            ),
            value(
              "drop.vy",
              -4.25,
              "Each update should add `GRAVITY` to `vy` after moving, so the climb slows down.",
            ),
            value("drop.life", 57, "Each update should take 1 off the drop's life."),
            dom(
              "#status",
              { text: "Drop at 203, 365.75" },
              "The status line should show the drop's new position.",
            ),
          ],
          hints: [
            "Four lines in `update()`, in the order of the task: move with the speeds first, then change the speed.",
            "A [method](/reference/method) changes its own object through [this](/reference/this), so `this.x += this.vx;` moves the particle that the method was called on. See the A ball that moves step.",
            "  update() {\n    this.x += this.__;\n    this.y += this.__;\n    this.vy += _______;\n    this.life -= _;\n  }\n\ndrop.______();\ndrop.update();\ndrop.update();",
          ],
        },
        {
          id: "animation-loop",
          text: "Write `loop()`, which updates the drop, renders it, shows its position in `#status` and asks for the next frame with `requestAnimationFrame(loop)`. Start it with `requestAnimationFrame(loop)` at the bottom.",
          checks: [
            dom(
              DROP,
              { style: { property: "left", value: "204px" } },
              "After one frame the drop should have moved one step, not jumped.",
              [wait(16)],
            ),
            dom(
              DROP,
              { style: { property: "left", value: "213px" } },
              "The drop should move one step in every frame, so after 10 frames it is 10 pixels further right.",
              [FRAMES_10],
            ),
            dom(
              DROP,
              { style: { property: "top", value: "334.5px" } },
              "The drop's height should follow its update in every frame: up fast, then slower.",
              [FRAMES_10],
            ),
            dom(
              "#status",
              { text: "Drop at 213, 334.5" },
              "The status line should follow the drop in every frame.",
              [FRAMES_10],
            ),
            dom(
              DROP,
              { style: { property: "left", value: "253px" } },
              "The loop should keep asking for frames, so the drop is still moving after 50 frames.",
              [wait(800)],
            ),
          ],
          hints: [
            "Each call of `loop` is one frame: update, draw, then ask for the next frame.",
            "`requestAnimationFrame(fn)` runs `fn` once, just before the browser next draws the page, so `loop` must ask again every time. See [animation frame](/reference/animation-frame) and [Timers and animation frames](/lessons/the-dom/timers-and-animation).",
            "function loop() {\n  drop.______();\n  render([____]);\n  statusLine.textContent = `Drop at ${drop.x}, ${drop.y}`;\n  _____________________(loop);\n}\n\nrequestAnimationFrame(____);",
          ],
        },
      ],
      filesAfter: files("after/drop-in-motion"),
    },
    {
      id: "an-object-in-charge",
      title: "An object in charge",
      summary: "One object creates, moves and removes many others.",
      kind: "concept",
      body: mdx("steps/08-an-object-in-charge.mdx"),
      example: {
        files: {
          "main.js":
            "class Firefly {\n  constructor(glow) {\n    this.glow = glow;\n  }\n\n  get alive() {\n    return this.glow > 0;\n  }\n\n  update() {\n    this.glow -= 1;\n  }\n}\n\nclass Jar {\n  constructor() {\n    this.flies = [];\n  }\n\n  add(count) {\n    for (let i = 0; i < count; i++) {\n      this.flies.push(new Firefly(1 + Math.floor(Math.random() * 4)));\n    }\n  }\n\n  update() {\n    this.flies.forEach((fly) => fly.update());\n    this.flies = this.flies.filter((fly) => fly.alive);\n  }\n}\n\nconst jar = new Jar();\njar.add(6);\nconsole.log(jar.flies.map((fly) => fly.glow));\nfor (let frame = 1; frame <= 4; frame++) {\n  jar.update();\n  console.log(`After frame ${frame}: ${jar.flies.length} still glowing`);\n}\n",
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "the-fountain",
      title: "The fountain",
      summary: "Write the Fountain class that spawns, moves and clears away drops.",
      kind: "practice",
      body: mdx("steps/09-the-fountain.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "fountain-class",
          text: "Write a class `Fountain` whose constructor takes `x` and `y`, stores them, and starts `particles` as an empty array and `frame` at 0. `spawn()` pushes `DROPS_PER_FRAME` new drops at the fountain's position, each with `vx = Math.random() * 2 - 1`, `vy = -4 - Math.random() * 2`, `DROP_LIFE` and `DROP_COLOR`. `update()` adds 1 to `frame`, calls `spawn()`, then updates every particle. Replace the single drop with `const fountain = new Fountain(200, 380)`, and make `loop` update the fountain and render its particles.",
          checks: [
            declaresClass("Fountain", "Declare a class called `Fountain`."),
            value(
              "fountain.particles.length",
              0,
              "Before the first frame, the fountain should hold no particles yet.",
            ),
            value("fountain.frame", 0, "The fountain's `frame` should start at 0."),
            dom(
              DROP,
              { count: 20 },
              "Every frame should add `DROPS_PER_FRAME` new drops, so 10 frames make 20 dots.",
              [FRAMES_10],
            ),
            dom(
              DROP,
              { count: 100 },
              "The drops should keep coming in every frame: 50 frames make 100 dots.",
              [wait(800)],
            ),
          ],
          hints: [
            "`spawn` is a `for` loop that runs `DROPS_PER_FRAME` times. `update` does three things, in order: count the frame, spawn, update each particle.",
            "This is [composition](/reference/composition): the fountain holds its particles in an [array](/reference/array) and is the only code that changes it. Inside its methods, `this.particles` is that array and `this.x` is the fountain's own position. See [Composition over inheritance](/lessons/objects-and-classes/composition).",
            "  spawn() {\n    for (let i = 0; i < _______________; i++) {\n      const vx = Math.random() * 2 - 1;\n      const vy = -4 - Math.random() * 2;\n      this.particles.push(new ________(this.x, this.y, vx, vy, DROP_LIFE, DROP_COLOR));\n    }\n  }\n\n  update() {\n    this.frame += 1;\n    this._____();\n    this.particles.forEach((particle) => particle.______());\n  }\n\nfunction loop() {\n  fountain.update();\n  render(fountain.__________);\n  requestAnimationFrame(loop);\n}",
          ],
        },
        {
          id: "clear-the-dead",
          text: "Give `Particle` a getter `alive` that is true while `life` is above 0. At the end of the fountain's `update()`, keep only the particles that are alive, with `filter`. Make `render` show the count in `#status`, like `Particles: 20`.",
          checks: [
            dom(
              "#status",
              { text: "Particles: 0" },
              "Before the first frame, the status line should show 0 particles, worded like the example in the task.",
            ),
            dom(
              "#status",
              { text: "Particles: 20" },
              "The status line should count the particles after every frame.",
              [FRAMES_10],
            ),
            dom(
              `${DROP}:nth-child(121)`,
              { exists: false },
              "A drop whose life has run out should be removed, so after 100 frames there are no more than 120 dots.",
              [wait(1600)],
            ),
            dom(
              `${DROP}:nth-child(100)`,
              { exists: true },
              "Only drops whose life has run out should be removed, so after 100 frames there are still more than 100 dots.",
              [wait(1600)],
            ),
            usesKeyword(
              "this",
              "Write `alive` as a getter in `Particle` that reads `this.life`.",
              "alive",
            ),
          ],
          hints: [
            "Drops live for `DROP_LIFE` frames, so until frame 60 nothing dies. After that, two drops die in every frame while two are born.",
            "A [getter](/reference/getter) is read without brackets: `particle.alive`. [filter](/reference/array-filter) returns a new array, so store it back in `this.particles`. See [Methods, getters and setters](/lessons/objects-and-classes/methods-getters-setters).",
            "  get _____() {\n    return this.life > _;\n  }\n\n// at the end of Fountain's update():\nthis.particles = this.particles.______((particle) => particle._____);\n\n// at the end of render():\nstatusLine.textContent = `Particles: ${particles.______}`;",
          ],
        },
      ],
      filesAfter: files("after/the-fountain"),
    },
    {
      id: "a-particle-with-a-twist",
      title: "A particle with a twist",
      summary: "A class that extends another inherits its methods, and can replace some of them.",
      kind: "concept",
      body: mdx("steps/10-a-particle-with-a-twist.mdx"),
      example: {
        files: {
          "main.js":
            'class Lamp {\n  constructor(room, watts) {\n    this.room = room;\n    this.watts = watts;\n  }\n\n  get kind() {\n    return "lamp";\n  }\n\n  describe() {\n    return `${this.room} ${this.kind}, ${this.watts} W`;\n  }\n}\n\nclass DimmerLamp extends Lamp {\n  constructor(room, watts, level) {\n    super(room, watts);\n    this.level = level;\n  }\n\n  get kind() {\n    return "dimmer";\n  }\n\n  describe() {\n    return `${super.describe()} at ${this.level}%`;\n  }\n}\n\nconst lamps = [new Lamp("Hall", 40), new DimmerLamp("Study", 60, 30)];\nlamps.forEach((lamp) => console.log(lamp.describe()));\nconsole.log(lamps[1] instanceof DimmerLamp, lamps[1] instanceof Lamp);\nconsole.log(lamps[0] instanceof DimmerLamp);\nconsole.log(lamps.filter((lamp) => lamp instanceof DimmerLamp).length);\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "sparks",
      title: "Sparks",
      summary: "Write Spark, which extends Particle: shorter lived, golden, and lighter.",
      kind: "practice",
      body: mdx("steps/11-sparks.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "spark-class",
          text: 'Give `Particle` a getter `kind` that returns `"drop"`. Write a class `Spark` that extends `Particle`. Its constructor takes `x`, `y`, `vx` and `vy`, and calls `super` with `SPARK_LIFE` and `SPARK_COLOR`. Its own getter `kind` returns `"spark"`. In `spawn()`, when `frame` is a multiple of `SPARK_EVERY`, push one spark with `vx = Math.random() * 4 - 2` and `vy` -3. In `render`, give each dot the classes `particle` and its `kind`.',
          checks: [
            usesKeyword("extends", "Declare `Spark` as a class that `extends` `Particle`."),
            usesKeyword(
              "super",
              "The `Spark` constructor should call `super(...)` to let `Particle` set up the spark.",
              "constructor",
            ),
            dom(
              "#stage .spark",
              { count: 2 },
              "One spark should appear every `SPARK_EVERY` frames, so 10 frames make 2 sparks.",
              [FRAMES_10],
            ),
            dom(
              "#stage .drop",
              { count: 20 },
              "Drops should still appear as before, each with the class `drop`.",
              [FRAMES_10],
            ),
            dom(
              "#stage .spark",
              { style: { property: "background-color", value: "rgb(255, 215, 0)" } },
              "A spark should be painted in `SPARK_COLOR`.",
              [FRAMES_10],
            ),
            dom(
              "#stage .spark",
              { count: 6 },
              "A spark should live for `SPARK_LIFE` frames and then be cleared away like a drop, so after 50 frames only the 6 youngest sparks are left.",
              [wait(800)],
            ),
          ],
          hints: [
            "`Spark` needs no `alive` getter of its own, and no copy of the six lines in `Particle`'s constructor: it inherits them.",
            "With [inheritance](/reference/inheritance), `class Spark extends Particle` gives every spark the methods and getters of `Particle`. In the constructor, the [super keyword](/reference/super-keyword) call `super(...)` runs `Particle`'s constructor with the arguments you choose. A getter with the same name in `Spark` replaces the one in `Particle`. See [Inheritance and super](/lessons/objects-and-classes/inheritance).",
            'class Spark _______ Particle {\n  constructor(x, y, vx, vy) {\n    _____(x, y, vx, vy, SPARK_LIFE, SPARK_COLOR);\n  }\n\n  get kind() {\n    return "_____";\n  }\n}\n\n// in spawn():\nif (this.frame % SPARK_EVERY === _) {\n  const vx = Math.random() * 4 - 2;\n  this.particles.push(new _____(this.x, this.y, vx, -3));\n}\n\n// in render():\ndot.className = `particle ${particle.____}`;',
          ],
        },
        {
          id: "spark-update",
          text: "Sparks feel only half the gravity. Give `Spark` its own `update()` that first calls `super.update()`, then takes `GRAVITY / 2` off `vy`.",
          checks: [
            usesKeyword(
              "super",
              "Spark's `update()` should call `super.update()` so a spark still moves like a particle.",
              "update",
            ),
            dom(
              '#stage .spark[style*="top: 363.875px"]',
              { exists: true },
              "After 10 frames the first spark should be higher than a full-gravity particle would be, because it falls with only half the gravity.",
              [FRAMES_10],
            ),
            dom(
              "#stage .drop",
              { count: 20 },
              "Drops should still move with the full gravity of `Particle`'s own `update()`.",
              [FRAMES_10],
            ),
          ],
          hints: [
            "Write a method called `update` inside `Spark`. It replaces `Particle`'s `update` for sparks only.",
            "In a method, `super.update()` runs the parent class's version of `update` on the same object, then your extra line changes `this.vy`. This is called [method overriding](/reference/method-overriding). See [Inheritance and super](/lessons/objects-and-classes/inheritance).",
            "  update() {\n    _____.update();\n    this.vy -= _______ / 2;\n  }",
          ],
        },
        {
          id: "count-sparks",
          text: "In `render`, count the sparks with `instanceof Spark`, and show them in `#status` after the total, like `Particles: 22 (2 sparks)`.",
          checks: [
            dom(
              "#status",
              { text: "Particles: 0 (0 sparks)" },
              "Before the first frame, the status line should count no particles and no sparks, worded like the example in the task.",
            ),
            dom(
              "#status",
              { text: "Particles: 22 (2 sparks)" },
              "After 10 frames the status line should count every particle, then the sparks among them.",
              [FRAMES_10],
            ),
            usesKeyword("instanceof", "Pick out the sparks with `instanceof Spark`."),
          ],
          hints: [
            "Filter the particles you are given, keeping the ones that were made by `Spark`.",
            "The [instanceof](/reference/instanceof) test `particle instanceof Spark` is true for objects built by `Spark` or by a class that extends it, and false for plain particles. See [Prototypes and the chain](/lessons/objects-and-classes/prototypes).",
            "const sparks = particles.______((particle) => particle __________ Spark);\nstatusLine.textContent = `Particles: ${particles.length} (${sparks.______} sparks)`;",
          ],
        },
      ],
      filesAfter: files("after/sparks"),
    },
    {
      id: "state-inside-the-object",
      title: "State inside the object",
      summary: "A method that flips a flag, and a loop that only works while the flag is on.",
      kind: "concept",
      body: mdx("steps/12-state-inside-the-object.mdx"),
      example: {
        files: {
          "main.js":
            'class MusicBox {\n  constructor(tune) {\n    this.tune = tune;\n    this.playing = false;\n    this.notes = 0;\n  }\n\n  toggle() {\n    this.playing = !this.playing;\n    return this.playing;\n  }\n\n  tick() {\n    if (this.playing) {\n      this.notes += 1;\n    }\n  }\n}\n\nconst box = new MusicBox("Rain song");\nbox.tick();\nconsole.log(box.toggle());\nbox.tick();\nbox.tick();\nconsole.log(box.toggle());\nbox.tick();\nconsole.log(`${box.tune}: ${box.notes} notes played`);\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "pause-and-resume",
      title: "Pause and resume",
      summary: "Freeze the fountain with a button, and start it again where it stopped.",
      kind: "practice",
      body: mdx("steps/13-pause-and-resume.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "toggle",
          text: "Give the fountain a `running` property that starts as `true`, and a `toggle()` method that flips it and returns the new value. In `loop`, update and render only while the fountain is running, but always ask for the next frame. When `#pause` is clicked, toggle the fountain and set the button's text to `Resume` while paused and `Pause` while running.",
          checks: [
            value("fountain.running", true, "The fountain should start running."),
            call(
              "fountain.toggle",
              [],
              false,
              "Calling `toggle()` on a running fountain should pause it and return `false`.",
            ),
            call(
              "fountain.toggle",
              [],
              true,
              "Calling `toggle()` again should start it again and return `true`.",
            ),
            dom(
              DROP,
              { count: 22 },
              "While paused, the fountain should not add, move or remove any particle.",
              [FRAMES_10, click("#pause"), wait(800)],
            ),
            dom(
              "#pause",
              { text: "Resume" },
              "While the fountain is paused, the button should offer to resume it.",
              [click("#pause")],
            ),
            dom(
              "#pause",
              { text: "Pause" },
              "A second click should start the fountain again and change the button back.",
              [click("#pause"), click("#pause")],
            ),
            dom(
              DROP,
              { count: 44 },
              "After resuming, the fountain should carry on from where it stopped: 20 running frames make 40 drops and 4 sparks.",
              [FRAMES_10, click("#pause"), wait(320), click("#pause"), FRAMES_10],
            ),
          ],
          hints: [
            "The loop keeps asking for frames all the time. Only the update and the render go inside an `if`.",
            "`!` turns `true` into `false` and back, so `this.running = !this.running;` flips the flag. The button's [event listener](/reference/event-listener) calls the method, then sets the text from the new [state](/reference/state). See [Methods, getters and setters](/lessons/objects-and-classes/methods-getters-setters).",
            'toggle() {\n  this.running = _this.running;\n  return this._______;\n}\n\nfunction loop() {\n  if (fountain._______) {\n    fountain.update();\n    render(fountain.particles);\n  }\n  requestAnimationFrame(loop);\n}\n\npauseButton.addEventListener("_____", () => {\n  fountain.______();\n  pauseButton.textContent = fountain.running ? "_____" : "______";\n});',
          ],
        },
      ],
      filesAfter: files("after/pause-and-resume"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Objects that move themselves, an object that manages them, and inheritance.",
      kind: "recap",
      body: mdx("steps/14-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your fountain further.",
      kind: "recap",
      body: mdx("steps/15-next-steps.mdx"),
    },
  ],
  extensions: [
    "Fade every particle out as it ages: store its starting life in the constructor, and set the dot's opacity to life divided by that starting life.",
    "Add a Bubble class that extends Particle and rises instead of falling, wobbling left and right a little each frame, and spawn one every 20 frames.",
    "Make the fountain follow the mouse: listen for pointer moves on #stage and set the fountain's x and y, so new drops start where the pointer is.",
  ],
});
