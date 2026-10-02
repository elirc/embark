import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const filmFacts = (rename: string, fallback: string) =>
  js(
    'const film = { title: "Night Tide", year: 1961, minutes: 84 };',
    `const { ${rename}, year, rating ${fallback} } = film;`,
    "console.log(`${filmTitle} (${year}) rated ${rating}`);",
  );

const FILM_CALLS = [
  "",
  'console.log(filmLine({ title: "Night Tide", year: 1961, minutes: 84 }));',
  'console.log(filmLine({ year: 2009, title: "Moon Garden" }));',
];

const MERGE = js(
  'const defaults = { theme: "light", size: 12 };',
  "const saved = { size: 16 };",
  "const settings = { ...defaults, ...saved };",
  "console.log(settings.size);",
  "const flipped = { ...saved, ...defaults };",
  "console.log(flipped.size);",
  "const list = [1, 2];",
  "const more = [...list, 3];",
  "console.log(list.length, more.length);",
);

const withDefaults = (body: string) =>
  js(
    'const DEFAULTS = { theme: "light", size: 12, sound: true };',
    "",
    "function withDefaults(choices) {",
    `  return ${body};`,
    "}",
    "",
    "const settings = withDefaults({ size: 16, sound: false });",
    "console.log(settings.theme, settings.size, settings.sound);",
  );

const ACCOUNT = [
  'import { render } from "hoist/card";',
  "",
  'const account = { title: "mo_plays", plan: "pro", pin: 4821, level: 12 };',
  "",
  "// Make shareable here: every property of account except pin.",
];

export default defineLesson({
  slug: "destructuring-and-spread",
  track: "arrays-and-objects",
  title: "Destructuring, spread, rest",
  summary:
    "Unpack objects and arrays into variables with destructuring, copy and merge them with spread, and gather what is left over with rest.",
  minutes: 30,
  access: "pro",
  concepts: ["destructuring", "spread", "rest", "default-values", "copying", "objects", "arrays"],
  glossary: ["destructuring", "spread-syntax", "shallow-copy"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-pulling-values-out.mdx"),
      example: {
        files: {
          "main.js": js(
            'const film = { title: "Night Tide", year: 1961, minutes: 84 };',
            "const { title, year } = film;",
            "console.log(title, year);",
            "const { rating = 0, title: filmTitle } = film;",
            "console.log(rating, filmTitle);",
            "",
            'const podium = ["Ana", "Ben", "Cleo"];',
            "const [gold, silver] = podium;",
            "const [, , bronze] = podium;",
            "console.log(gold, silver, bronze);",
            "",
            "const scores = { Ana: 7, Ben: 4 };",
            "for (const [player, points] of Object.entries(scores)) {",
            "  console.log(`${player} has ${points}`);",
            "}",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "film-facts",
        type: "blanks",
        prompt:
          "Fill in the blanks in the destructuring line. The first blank stores `title` in a variable called `filmTitle`. The second gives `rating` a default of `0`, because this film has no rating. The program should print `Night Tide (1961) rated 0`.",
        mode: "console",
        starter: { "main.js": filmFacts("{{rename}}", "{{fallback}}") },
        solution: { "main.js": filmFacts("title: filmTitle", "= 0") },
        blanks: [
          { id: "rename", answer: "title: filmTitle", accept: ["title:filmTitle"] },
          { id: "fallback", answer: "= 0", accept: ["=0"] },
        ],
        wrongExample: { "main.js": filmFacts("filmTitle", "= 0") },
        checks: [
          {
            type: "value",
            name: "filmTitle",
            expected: "Night Tide",
            message: "filmTitle should hold the film's title property.",
          },
          {
            type: "value",
            name: "rating",
            expected: 0,
            message: "rating should fall back to the number 0, since the film has no rating.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Night Tide (1961) rated 0",
            message: "The console should show the title, the year in brackets and the rating.",
          },
        ],
        hints: [
          "The first blank needs the key that exists in the object and the new name. The second needs a default.",
          "In a pattern, `key: newName` stores a property under another name, and `name = value` gives a default for a missing key. See the section on pulling values out and [destructuring](/reference/destructuring).",
          "const { _____: filmTitle, year, rating _ _ } = film;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "film-line",
        type: "code",
        prompt:
          "Write a function `filmLine` that takes one film object and destructures `title`, `year` and `minutes` right in its parameter list, with `minutes` defaulting to `90`. It returns text like `Night Tide, 1961, 84 min`. For a film without minutes it uses the default: `Moon Garden, 2009, 90 min`.",
        mode: "console",
        starter: { "main.js": js("// Write filmLine here.", "", ...FILM_CALLS) },
        solution: {
          "main.js": js(
            "// Write filmLine here.",
            "function filmLine({ title, year, minutes = 90 }) {",
            "  return `${title}, ${year}, ${minutes} min`;",
            "}",
            ...FILM_CALLS,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function filmLine({ title, year, minutes }) {",
            "  return `${title}, ${year}, ${minutes} min`;",
            "}",
            ...FILM_CALLS,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "filmLine",
            args: [{ title: "Night Tide", year: 1961, minutes: 84 }],
            expected: "Night Tide, 1961, 84 min",
            message: "filmLine should give back the title, year and minutes, separated by commas.",
          },
          {
            type: "call",
            fn: "filmLine",
            args: [{ year: 2016, minutes: 102, title: "Paper Boats" }],
            expected: "Paper Boats, 2016, 102 min",
            message: "filmLine should work whatever order the properties come in.",
          },
          {
            type: "call",
            fn: "filmLine",
            args: [{ title: "Moon Garden", year: 2009 }],
            expected: "Moon Garden, 2009, 90 min",
            message: "A film with no minutes should use the default of 90.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Night Tide, 1961, 84 min\nMoon Garden, 2009, 90 min",
            message: "The console should show a line for each of the two films at the bottom.",
          },
        ],
        hints: [
          "The parameter list can hold a pattern in curly brackets instead of one name.",
          "Write the three keys inside `{ }` where the parameter goes, and add `= 90` after `minutes`. A template literal builds the text. See the section on pulling values out and [destructuring](/reference/destructuring).",
          "function filmLine({ _____, ____, _______ = __ }) {\n  return `${title}, ${year}, ${minutes} min`;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-spread.mdx"),
      example: {
        files: {
          "main.js": js(
            'const morning = ["tea", "toast"];',
            'const lunch = ["soup"];',
            'const day = [...morning, ...lunch, "apple"];',
            "console.log(day);",
            "",
            'const defaults = { theme: "light", size: 12, sound: true };',
            "const saved = { size: 16 };",
            "const settings = { ...defaults, ...saved };",
            "const quiet = { ...settings, sound: false };",
            "console.log(settings);",
            "console.log(quiet);",
            "console.log(Math.max(...[3, 9, 4]));",
            "",
            'const a = { title: "Trip", tags: ["sea"] };',
            "const b = { ...a };",
            'b.title = "Copy";',
            'b.tags.push("new");',
            "console.log(a);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "merge-order",
        type: "predict",
        prompt:
          "Two merges with the same objects in a different order, then an array copy. Type the three lines the program prints, then run it to check.",
        mode: "console",
        starter: { "main.js": MERGE },
        solution: { "main.js": MERGE },
        answer: "16\n12\n2 3",
        wrongAnswer: "16\n16\n3 3",
        hints: [
          "In each merge, which object's `size` is written last?",
          "When two spread objects share a key, the later one wins. Spreading `list` into a new array copies its items, so `list` itself keeps its length. See the section on spread and [spread syntax](/reference/spread-syntax).",
          "16\n__\n_ _",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "keep-choices",
        type: "fix",
        prompt:
          "`withDefaults` should fill in any setting the user did not choose, but keep every choice they did make. The program should print `light 16 false`, yet it prints `light 12 true`: the defaults overwrite the choices. Fix the merge.",
        mode: "console",
        starter: { "main.js": withDefaults("{ ...choices, ...DEFAULTS }") },
        solution: { "main.js": withDefaults("{ ...DEFAULTS, ...choices }") },
        wrongExample: { "main.js": withDefaults("{ ...choices }") },
        checks: [
          {
            type: "call",
            fn: "withDefaults",
            args: [{ size: 20 }],
            expected: { theme: "light", size: 20, sound: true },
            message:
              "withDefaults should keep the user's choice and fill every other setting from the defaults.",
          },
          {
            type: "call",
            fn: "withDefaults",
            args: [{}],
            expected: { theme: "light", size: 12, sound: true },
            message: "With no choices at all, withDefaults should give back every default.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "light 16 false",
            message: "The console should show the default theme with the user's size and sound.",
          },
        ],
        hints: [
          "Both objects have a `size`. Which one is written into the new object last?",
          "In `{ ...first, ...second }`, a key in `second` replaces the same key from `first`. The user's choices must be the ones that win. See the section on spread and [spread syntax](/reference/spread-syntax).",
          "return { ...________, ...choices };",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-rest.mdx"),
      example: {
        files: {
          "main.js": js(
            'const queue = ["Ana", "Ben", "Cleo", "Dev"];',
            "const [first, ...waiting] = queue;",
            "console.log(first);",
            "console.log(waiting);",
            "",
            'const account = { user: "mo", pin: 4821, plan: "pro" };',
            "const { pin, ...shareable } = account;",
            "console.log(pin);",
            "console.log(shareable);",
            "console.log(account);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "share-account",
        type: "code",
        prompt:
          "The card should show the account without its secret pin. Use destructuring with rest to declare `shareable`: a new object with every property of `account` except `pin`. Leave `account` itself unchanged. The last line draws the card.",
        mode: "canvas",
        starter: { "main.js": js(...ACCOUNT, "", "", "render(shareable);") },
        solution: {
          "main.js": js(
            ...ACCOUNT,
            "const { pin, ...shareable } = account;",
            "",
            "render(shareable);",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...ACCOUNT,
            "delete account.pin;",
            "const shareable = account;",
            "",
            "render(shareable);",
          ),
        },
        checks: [
          {
            type: "value",
            name: "shareable",
            expected: { title: "mo_plays", plan: "pro", level: 12 },
            message: "shareable should hold every property of account except the pin.",
          },
          {
            type: "value",
            name: "account.pin",
            expected: 4821,
            message: "account itself should still have its pin; only the new object leaves it out.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "mo_plays", plan: "pro", level: 12 }],
            message: "The card should show the account's name, plan and level.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "..." },
            message: "Make shareable with a rest pattern: three dots before its name.",
          },
        ],
        hints: [
          "Name the property you want to leave out, and let the three dots collect the rest.",
          "In `const { a, ...others } = obj;`, `a` gets one property and `others` becomes a new object with all the rest. The original object does not change. See the section on rest and [destructuring](/reference/destructuring).",
          "const { ___, ...shareable } = _______;",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "destructuring-skip-item",
      prompt: "After `const [a, , c] = [1, 2, 3];`, what is `c`?",
      options: [
        {
          id: "a",
          text: "`3`",
          explanation: "Right. The empty slot between the commas skips item 1, so c gets item 2.",
        },
        {
          id: "b",
          text: "`2`",
          explanation: "No. The extra comma skips the 2; c is the third name in the pattern.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. The array has three items, so the third position has a value.",
        },
        {
          id: "d",
          text: "A SyntaxError",
          explanation: "No. An empty slot is allowed in an array pattern; it skips an item.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "destructuring-default-zero",
      prompt: "After `const { size = 10 } = { size: 0 };`, what is `size`?",
      options: [
        {
          id: "a",
          text: "`0`",
          explanation:
            "Right. The default is used only when the value is undefined, and 0 is a real value.",
        },
        {
          id: "b",
          text: "`10`",
          explanation:
            "No. 0 is falsy, but defaults only replace undefined, not every falsy value.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. The object has a size, so size gets its value.",
        },
        {
          id: "d",
          text: "`{ size: 0 }`",
          explanation: "No. The pattern pulls out one property, not the whole object.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "spread-later-wins",
      prompt: "What is `{ ...{ a: 1, b: 2 }, ...{ b: 3 } }`?",
      options: [
        {
          id: "a",
          text: "`{ a: 1, b: 3 }`",
          explanation: "Right. Both objects have b, and the later one wins.",
        },
        {
          id: "b",
          text: "`{ a: 1, b: 2 }`",
          explanation: "No. The first value of b is replaced by the one spread after it.",
        },
        {
          id: "c",
          text: "`{ a: 1, b: 2, b: 3 }`",
          explanation: "No. An object cannot have the same key twice.",
        },
        {
          id: "d",
          text: "`{ a: 1, b: 5 }`",
          explanation: "No. Spread copies values; it never adds them together.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "spread-shallow",
      prompt:
        'After `const b = { ...a };`, where `a.tags` is an array, the program runs `b.tags.push("x");`. Does `a.tags` change?',
      options: [
        {
          id: "a",
          text: "Yes, because both objects point at the same tags array",
          explanation: "Right. Spread makes a shallow copy: the inner array is shared, not copied.",
        },
        {
          id: "b",
          text: "No, because b is a copy",
          explanation: "No. Only the top level is copied. Use structuredClone for a deep copy.",
        },
        {
          id: "c",
          text: "No, because push is not allowed on a copy",
          explanation: "No. push works on any array, and this array is shared.",
        },
        {
          id: "d",
          text: "The program stops with a TypeError",
          explanation: "No. b.tags is a real array, so push works.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "rest-object",
      prompt: "After `const { id, ...details } = { id: 1, x: 2, y: 3 };`, what is `details`?",
      options: [
        {
          id: "a",
          text: "`{ x: 2, y: 3 }`",
          explanation: "Right. Rest gathers every property that was not named into a new object.",
        },
        {
          id: "b",
          text: "`[2, 3]`",
          explanation: "No. In an object pattern, rest gives an object, not an array.",
        },
        {
          id: "c",
          text: "`{ id: 1, x: 2, y: 3 }`",
          explanation: "No. id was named first, so it is left out of details.",
        },
        {
          id: "d",
          text: "`1`",
          explanation: "No. That is the value of id.",
        },
      ],
      correct: ["a"],
    },
  ],
});
