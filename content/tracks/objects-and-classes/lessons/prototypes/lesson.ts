import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const PLANT_HEAD = [
  "const plant = {",
  "  ml: 100,",
  "  water() {",
  "    return `${this.name} gets ${this.ml} ml`;",
  "  },",
  "};",
  "",
  "// Make fern and cactus here.",
];
const PLANT_TAIL = ["", "console.log(fern.water());", "console.log(cactus.water());"];

const SOUNDS = js(
  'const base = { sound: "hum" };',
  "const fan = Object.create(base);",
  "const fridge = Object.create(base);",
  'fridge.sound = "buzz";',
  'base.sound = "whirr";',
  "console.log(fan.sound);",
  "console.log(fridge.sound);",
  "console.log(Object.keys(fan).length);",
);

const settings = (test: string) =>
  js(
    'const defaults = { theme: "light", size: 14, sound: true };',
    "const mine = Object.create(defaults);",
    "mine.size = 18;",
    "mine.sound = false;",
    "",
    "// The settings this person changed themselves.",
    `const changed = ["theme", "size", "sound"].filter((key) => ${test});`,
    "console.log(changed);",
  );

const CHAIN_TAIL = [
  "",
  "const animal = { legs: 4 };",
  "const cat = Object.create(animal);",
  "console.log(chainLength(cat));",
  "console.log(chainLength([1, 2]));",
  "console.log(chainLength(Object.create(null)));",
];

const chainLength = (start: string) =>
  js(
    "// Write chainLength(obj) here.",
    "function chainLength(obj) {",
    "  let count = 0;",
    `  let current = ${start};`,
    "  while (current !== null) {",
    "    count = count + 1;",
    "    current = Object.getPrototypeOf(current);",
    "  }",
    "  return count;",
    "}",
    ...CHAIN_TAIL,
  );

const guide = (make: string, proto: string, own: string) =>
  js(
    "const guide = {",
    "  greet() {",
    "    return `Hi, I am ${this.name}`;",
    "  },",
    "};",
    "",
    `const ana = ${make}(guide);`,
    'ana.name = "Ana";',
    "console.log(ana.greet());",
    `console.log(Object.getPrototypeOf(ana) === ${proto});`,
    `console.log(Object.${own}(ana, "greet"));`,
  );

export default defineLesson({
  slug: "prototypes",
  track: "objects-and-classes",
  title: "Prototypes and the chain",
  summary:
    "Share methods between objects through prototypes, follow the lookup along the prototype chain, and tell own properties from inherited ones.",
  minutes: 25,
  access: "pro",
  concepts: ["prototypes", "prototype-chain", "object-create", "own-properties", "objects"],
  glossary: ["prototype", "prototype-chain", "own-property"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-looking-up-the-chain.mdx"),
      example: {
        files: {
          "main.js": js(
            "const animal = {",
            "  legs: 4,",
            "  describe() {",
            "    return `${this.name} has ${this.legs} legs`;",
            "  },",
            "};",
            "",
            "const cat = Object.create(animal);",
            'cat.name = "Cat";',
            "const hen = Object.create(animal);",
            'hen.name = "Hen";',
            "hen.legs = 2;",
            "",
            "console.log(cat.describe());",
            "console.log(hen.describe());",
            "console.log(cat, hen);",
            "console.log(animal.legs);",
            "console.log(Object.getPrototypeOf(cat) === animal);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "plant-family",
        type: "code",
        prompt:
          '`plant` holds a shared `water` method and a default `ml` of 100. Make two objects that use `plant` as their prototype: `fern`, with its own `name` of `"Fern"`, and `cactus`, with its own `name` of `"Cactus"` and its own `ml` of `20`. Do not copy `water` into them, and do not change `plant`. The program should print `Fern gets 100 ml` and `Cactus gets 20 ml`.',
        mode: "console",
        starter: { "main.js": js(...PLANT_HEAD, ...PLANT_TAIL) },
        solution: {
          "main.js": js(
            ...PLANT_HEAD,
            "const fern = Object.create(plant);",
            'fern.name = "Fern";',
            "const cactus = Object.create(plant);",
            'cactus.name = "Cactus";',
            "cactus.ml = 20;",
            ...PLANT_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            ...PLANT_HEAD,
            'const fern = { ...plant, name: "Fern" };',
            'const cactus = { ...plant, name: "Cactus", ml: 20 };',
            ...PLANT_TAIL,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "fern.water",
            args: [],
            expected: "Fern gets 100 ml",
            message: "fern.water() should use the fern's own name and the default amount.",
          },
          {
            type: "call",
            fn: "cactus.water",
            args: [],
            expected: "Cactus gets 20 ml",
            message: "cactus.water() should use the cactus's own name and its own amount.",
          },
          {
            type: "value",
            name: "plant.ml",
            expected: 100,
            message: "plant should keep its default amount of 100 for every other plant.",
          },
          {
            type: "value",
            name: "fern",
            expected: { name: "Fern" },
            message:
              "fern should hold only its own name. The water method and the default amount should come from plant, through the prototype.",
          },
          {
            type: "value",
            name: "cactus",
            expected: { name: "Cactus", ml: 20 },
            message:
              "cactus should hold only its own name and amount. The water method should come from plant, through the prototype.",
          },
        ],
        hints: [
          "Start each object from `Object.create(plant)`, then give it only what is different.",
          "`Object.create(proto)` makes an empty object whose prototype is `proto`. Reading a missing property follows the chain to `plant`; assigning puts the property on the new object only. See the section on looking up the chain and [prototype](/reference/prototype).",
          'const fern = Object.______(plant);\nfern.name = "____";\nconst cactus = Object.______(plant);\ncactus.name = "______";\ncactus.ml = __;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "shared-sound",
        type: "predict",
        prompt:
          "Two machines share one prototype. One sets its own sound, then the prototype changes. Type the three lines the program prints. Then run it to check.",
        mode: "console",
        starter: { "main.js": SOUNDS },
        solution: { "main.js": SOUNDS },
        answer: "whirr\nbuzz\n0",
        wrongAnswer: "hum\nbuzz\n1",
        hints: [
          "Which of the two machines has a `sound` of its own? Which one has to ask `base`?",
          "Reading follows the chain to the prototype at the moment you read, so a later change to `base` shows through. An own property stops the lookup early. `Object.keys` lists own properties only. See the section on looking up the chain and [prototype chain](/reference/prototype-chain).",
          "_____\nbuzz\n_",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-own-or-inherited.mdx"),
      example: {
        files: {
          "main.js": js(
            "const scores = [3, 7];",
            'console.log(Object.hasOwn(scores, "map"));',
            'console.log("map" in scores);',
            "console.log(Object.getPrototypeOf(scores) === Array.prototype);",
            "console.log(Object.getPrototypeOf(Array.prototype) === Object.prototype);",
            "console.log(Object.getPrototypeOf(Object.prototype));",
            "console.log(scores.map === [1, 2].map);",
            "",
            "const base = { wheels: 2 };",
            "const bike = Object.create(base);",
            'bike.color = "red";',
            "console.log(Object.keys(bike));",
            'console.log(bike.hasOwnProperty("wheels"));',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "own-or-in",
        type: "choice",
        prompt:
          "Read the code in the example, then answer the question. Run the example if you want to test an idea.",
        example: {
          files: {
            "main.js": js(
              "const base = { wheels: 2 };",
              "const bike = Object.create(base);",
              'bike.color = "red";',
            ),
          },
          mode: "console",
        },
        question: {
          id: "own-or-in-question",
          prompt: "Which of these expressions is `false` for this `bike`?",
          options: [
            {
              id: "a",
              text: '`"wheels" in bike`',
              explanation:
                "This one is true: in also looks along the prototype chain, and base has wheels.",
            },
            {
              id: "b",
              text: '`Object.hasOwn(bike, "wheels")`',
              explanation:
                "Right. wheels lives on base, not on bike itself, so it is inherited, not an own property.",
            },
            {
              id: "c",
              text: '`Object.hasOwn(bike, "color")`',
              explanation:
                "This one is true: color was assigned to bike, so it is an own property.",
            },
            {
              id: "d",
              text: '`"color" in bike`',
              explanation: "This one is true: in finds own properties as well as inherited ones.",
            },
          ],
          correct: ["b"],
        },
        hints: [
          "Sort the two properties first: which one did `bike` get itself, and which one does it borrow?",
          "`Object.hasOwn` is true only for own properties; `in` is true for own and inherited ones. See the section on own or inherited properties and [own property](/reference/own-property).",
          "Look for the question that asks about an inherited property but only accepts own ones.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "changed-settings",
        type: "fix",
        prompt:
          '`mine` uses `defaults` as its prototype and sets two settings itself. `changed` should list only the settings this person changed, `["size", "sound"]`, but the program lists all three. Fix the test inside `filter`.',
        mode: "console",
        starter: { "main.js": settings("key in mine") },
        solution: { "main.js": settings("Object.hasOwn(mine, key)") },
        wrongExample: { "main.js": settings("mine[key] !== undefined") },
        checks: [
          {
            type: "value",
            name: "changed",
            expected: ["size", "sound"],
            message:
              "changed should hold only the keys that mine set itself, in the order of the list.",
          },
          {
            type: "output",
            mode: "equals",
            expected: '["size", "sound"]',
            message: "The console should show the list of changed settings.",
          },
        ],
        hints: [
          "`theme` is not on `mine` at all. Why does the test still say yes for it?",
          "`key in mine` also finds properties on the prototype. Ask whether the key is an own property instead. See the section on own or inherited properties and [own property](/reference/own-property).",
          "(key) => Object.______(mine, key)",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "chain-length",
        type: "code",
        prompt:
          "Write a function `chainLength(obj)` that counts the links in an object's prototype chain: how many prototypes there are above `obj` before the chain reaches `null`. A plain object such as `{}` gives `1` (just `Object.prototype`), an array gives `2`, and an object made with `Object.create(null)` gives `0`. Use `Object.getPrototypeOf` in a `while` loop.",
        mode: "console",
        starter: { "main.js": js("// Write chainLength(obj) here.", ...CHAIN_TAIL) },
        solution: { "main.js": chainLength("Object.getPrototypeOf(obj)") },
        wrongExample: { "main.js": chainLength("obj") },
        checks: [
          {
            type: "call",
            fn: "chainLength",
            args: [{}],
            expected: 1,
            message: "A plain object has one prototype above it, so chainLength should give 1.",
          },
          {
            type: "call",
            fn: "chainLength",
            args: [[1, 2]],
            expected: 2,
            message:
              "An array has two prototypes above it, Array.prototype and Object.prototype, so chainLength should give 2.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "2\n2\n0",
            message:
              "The console should show the chain lengths of the cat, the array and the object with no prototype.",
          },
        ],
        hints: [
          "Start from the object's prototype, not from the object itself, and keep stepping up until you reach `null`.",
          "`Object.getPrototypeOf(x)` gives the next link of the chain, and the last link's prototype is `null`. Count one for each link you visit. See the section on own or inherited properties and [prototype chain](/reference/prototype-chain).",
          "function chainLength(obj) {\n  let count = 0;\n  let current = Object.______________(obj);\n  while (current !== ____) {\n    count = count + 1;\n    current = Object.______________(current);\n  }\n  return _____;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "guide-ana",
        type: "blanks",
        prompt:
          "Fill in the blanks so that `ana` uses `guide` as her prototype, and the program prints `Hi, I am Ana`, then `true` (her prototype is `guide`), then `false` (`greet` is not her own property).",
        mode: "console",
        starter: { "main.js": guide("{{make}}", "{{proto}}", "{{own}}") },
        solution: { "main.js": guide("Object.create", "guide", "hasOwn") },
        blanks: [
          { id: "make", answer: "Object.create" },
          { id: "proto", answer: "guide" },
          { id: "own", answer: "hasOwn" },
        ],
        wrongExample: { "main.js": guide("Object", "guide", "hasOwn") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Hi, I am Ana\ntrue\nfalse",
            message:
              "The console should show the greeting, then whether guide is the prototype, then whether greet is an own property.",
          },
          {
            type: "value",
            name: "ana",
            expected: { name: "Ana" },
            message: "ana should hold only her own name; greet should come from guide.",
          },
        ],
        hints: [
          "One blank makes the object, one names the object you compare with, and one asks about own properties.",
          "`Object.create(proto)` makes an object with `proto` as its prototype, and `Object.hasOwn(obj, key)` is true only for own properties. See the section on looking up the chain and [own property](/reference/own-property).",
          'const ana = Object.______(guide);\nconsole.log(Object.getPrototypeOf(ana) === _____);\nconsole.log(Object.______(ana, "greet"));',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "prototypes-missing-property",
      prompt:
        "You read `pet.speak`, and `pet` itself has no `speak` property. What does JavaScript do?",
      options: [
        {
          id: "a",
          text: "Looks for `speak` on the prototype, then up the chain",
          explanation:
            "Right. The lookup follows the prototype chain and gives undefined only when it reaches null.",
        },
        {
          id: "b",
          text: "Gives `undefined` straight away",
          explanation: "No. undefined comes only after every link of the chain has been checked.",
        },
        {
          id: "c",
          text: "Stops with a ReferenceError",
          explanation:
            "No. A missing property is never a ReferenceError; that is for unknown variable names.",
        },
        {
          id: "d",
          text: "Copies `speak` from the prototype onto `pet`",
          explanation: "No. Reading never copies anything; pet stays exactly as it was.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "prototypes-object-create",
      prompt: "What does `Object.create(robot)` give back?",
      options: [
        {
          id: "a",
          text: "A new, empty object whose prototype is `robot`",
          explanation: "Right. It has no own properties yet, but it can use everything robot has.",
        },
        {
          id: "b",
          text: "A copy of `robot` with all its properties",
          explanation: "No. Nothing is copied; the new object only links to robot.",
        },
        {
          id: "c",
          text: "`robot` itself",
          explanation: "No. It is a different object; changing it does not change robot.",
        },
        {
          id: "d",
          text: "A new object whose prototype is `null`",
          explanation: "No. That is what Object.create(null) gives.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "prototypes-array-methods",
      prompt: "Where does the `map` method of `[1, 2, 3]` live?",
      options: [
        {
          id: "a",
          text: "On `Array.prototype`, shared by every array",
          explanation:
            "Right. Arrays find map through the prototype chain; there is one copy for all of them.",
        },
        {
          id: "b",
          text: "On the array itself, as an own property",
          explanation: 'No. Object.hasOwn([1, 2, 3], "map") is false.',
        },
        {
          id: "c",
          text: "On `Object.prototype`",
          explanation:
            "No. Object.prototype holds methods every object has, such as hasOwnProperty. Array methods sit one link earlier.",
        },
        {
          id: "d",
          text: "In a hidden copy made when the array is created",
          explanation: "No. No copy is made; every array shares the same function.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "prototypes-writing",
      prompt:
        "`cat` uses `animal` as its prototype, and `animal.legs` is 4. What does `cat.legs = 3;` do?",
      options: [
        {
          id: "a",
          text: "Adds an own `legs` property to `cat`; `animal.legs` stays 4",
          explanation:
            "Right. Writing never follows the chain. From now on cat's own legs hides animal's.",
        },
        {
          id: "b",
          text: "Changes `animal.legs` to 3",
          explanation:
            "No. Only reading follows the chain; assigning always targets the object itself.",
        },
        {
          id: "c",
          text: "Stops with a TypeError",
          explanation: "No. Adding a property to an ordinary object is always allowed.",
        },
        {
          id: "d",
          text: "Nothing, because `legs` belongs to `animal`",
          explanation: "No. The assignment works; it just lands on cat rather than animal.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "prototypes-get-prototype",
      prompt: "What is the recommended way to read an object's prototype in your own code?",
      options: [
        {
          id: "a",
          text: "`Object.getPrototypeOf(obj)`",
          explanation: "Right. It is the clear, modern way to ask for the link.",
        },
        {
          id: "b",
          text: "`obj.__proto__`",
          explanation:
            "No. It reaches the same link, but it is an old accessor kept for older code.",
        },
        {
          id: "c",
          text: "`obj.prototype`",
          explanation:
            "No. An ordinary object has no prototype property; that name is used on classes and functions, as in Array.prototype.",
        },
        {
          id: "d",
          text: "`Object.keys(obj)`",
          explanation: "No. That lists the object's own keys and says nothing about its prototype.",
        },
      ],
      correct: ["a"],
    },
  ],
});
