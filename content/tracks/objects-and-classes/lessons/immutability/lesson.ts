import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const FROZEN_BOX = js(
  'const box = Object.freeze({ label: "Tools", items: ["saw"] });',
  'box.items.push("drill");',
  "console.log(box.items.length);",
  'box.label = "Toys";',
  "console.log(box.label);",
);

const ADD_TAG_SCAFFOLD = [
  'const updated = addTag(original, "blue");',
  "console.log(original);",
  "console.log(updated);",
];

const addTag = (body: string[]) =>
  js(
    'const original = ["red"];',
    "",
    "// Write addTag(tags, tag) here.",
    ...body,
    "",
    ...ADD_TAG_SCAFFOLD,
  );

const TASKS = [
  'import { render } from "hoist/card";',
  "",
  "const before = [",
  '  { id: 1, title: "Buy seeds", done: true },',
  '  { id: 2, title: "Water plants", done: false },',
  '  { id: 3, title: "Fix fence", done: false },',
  "];",
  "",
  "// Write complete(tasks, id) here.",
];

const TASKS_SCAFFOLD = [
  "const after = complete(before, 2);",
  "render(after[1]);",
  "console.log(before[1].done, after[1].done);",
];

const updates = (spread: string, method: string) =>
  js(
    "function rename(user, name) {",
    `  return { ${spread}user, name: name };`,
    "}",
    "",
    "function removeItem(items, id) {",
    `  return items.${method}((item) => item.id !== id);`,
    "}",
    "",
    'const user = { name: "Kai", city: "Lima" };',
    'const renamed = rename(user, "Kira");',
    "const items = [{ id: 1 }, { id: 2 }, { id: 3 }];",
    "const fewer = removeItem(items, 2);",
    "console.log(user.name, renamed.name, renamed.city);",
    "console.log(items.length, fewer.length);",
  );

const louder = (body: string[]) =>
  js(
    'const DEFAULTS = Object.freeze({ volume: 3, theme: "dark" });',
    "",
    "function louder(settings) {",
    ...body,
    "}",
    "",
    "const next = louder(DEFAULTS);",
    "console.log(DEFAULTS.volume, next.volume);",
  );

export default defineLesson({
  slug: "immutability",
  track: "objects-and-classes",
  title: "Immutability and copying",
  summary:
    "Tell const from frozen, see why Object.freeze is shallow, and update objects and arrays by returning new copies with spread, map and filter instead of mutating them.",
  minutes: 25,
  access: "pro",
  concepts: ["immutability", "object-freeze", "copying", "spread", "mutation", "references"],
  glossary: ["immutability", "object-freeze", "mutation", "reference", "shallow-copy", "deep-copy"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-const-is-not-frozen.mdx"),
      example: {
        files: {
          "main.js": js(
            "const plan = { days: 3 };",
            "plan.days = 5; // const allows this",
            "console.log(plan.days);",
            "",
            'const settings = Object.freeze({ theme: "dark", tags: ["new"] });',
            "console.log(Object.isFrozen(settings)); // isFrozen asks whether an object is frozen",
            "",
            "// Instead of changing settings, make a new object:",
            'const lighter = { ...settings, theme: "light" };',
            "console.log(settings.theme, lighter.theme);",
            "",
            "// Shallow: the array inside is not frozen.",
            'settings.tags.push("beta");',
            "console.log(settings.tags);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "frozen-box",
        type: "predict",
        prompt:
          "The box is frozen. Read the program and type what it prints, including the error line if it stops with one. Then run it to check.",
        mode: "console",
        starter: { "main.js": FROZEN_BOX },
        solution: { "main.js": FROZEN_BOX },
        answer: "2\nTypeError: Cannot assign to read only property 'label' of object '#<Object>'",
        wrongAnswer: "1\nTools",
        hints: [
          "Two different things are changed: something inside the box, and a property of the box itself.",
          "`Object.freeze` is shallow, so the array inside can still grow. Changing the frozen object's own property throws, because Hoist runs your code in strict mode. See the section on const and freeze and [Object.freeze](/reference/object-freeze).",
          "_\nTypeError: Cannot assign to read only property '_____' of object '#<Object>'",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-copy-then-change.mdx"),
      example: {
        files: {
          "main.js": js(
            "// Mutation: one object, two names",
            'const plan = { city: "Oslo", days: 3 };',
            "const samePlan = plan;",
            "samePlan.days = 5;",
            "console.log(plan.days);",
            "",
            "// Copy, then change: a second object",
            'const trip = { city: "Rome", days: 3 };',
            "const longer = { ...trip, days: 5 };",
            "console.log(trip.days, longer.days);",
            "",
            "// Arrays: spread and map make new arrays",
            'const stops = ["park", "museum"];',
            'const more = [...stops, "market"];',
            "const loud = stops.map((stop) => stop.toUpperCase());",
            "console.log(stops, more, loud);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "add-tag",
        type: "code",
        prompt:
          'Write a function `addTag(tags, tag)` that returns a new array with all the old tags followed by `tag`. It must not change the array it was given. The program should print `["red"]`, then `["red", "blue"]`.',
        mode: "console",
        starter: { "main.js": addTag(["", ""]) },
        solution: {
          "main.js": addTag(["function addTag(tags, tag) {", "  return [...tags, tag];", "}"]),
        },
        wrongExample: {
          "main.js": addTag([
            "function addTag(tags, tag) {",
            "  tags.push(tag);",
            "  return tags;",
            "}",
          ]),
        },
        checks: [
          {
            type: "call",
            fn: "addTag",
            args: [["sale", "new"], "gift"],
            expected: ["sale", "new", "gift"],
            message: "addTag should give back the old tags with the new one added at the end.",
          },
          {
            type: "value",
            name: "original",
            expected: ["red"],
            message: "The array passed to addTag should be left exactly as it was.",
          },
          {
            type: "value",
            name: "updated",
            expected: ["red", "blue"],
            message: "The array addTag gives back should hold the old tag and the new one.",
          },
        ],
        hints: [
          "Build a brand new array instead of changing `tags`.",
          "`push` mutates the array you pass in, and the caller still holds it. Spread copies the old items into a new array literal, and you can list more items after it. See the section on copying and [shallow copy](/reference/shallow-copy).",
          "function addTag(tags, tag) {\n  return [___tags, ___];\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "complete-task",
        type: "code",
        prompt:
          "Write a function `complete(tasks, id)` that returns a new array in which the task with that `id` has `done: true`. Use `map`, and return a spread copy for the changed task and the task itself for the others. The original list must not change. The card shows the updated task.",
        mode: "canvas",
        starter: { "main.js": js(...TASKS, "", "", ...TASKS_SCAFFOLD) },
        solution: {
          "main.js": js(
            ...TASKS,
            "function complete(tasks, id) {",
            "  return tasks.map((task) => (task.id === id ? { ...task, done: true } : task));",
            "}",
            "",
            ...TASKS_SCAFFOLD,
          ),
        },
        wrongExample: {
          "main.js": js(
            ...TASKS,
            "function complete(tasks, id) {",
            "  return tasks.map((task) => {",
            "    if (task.id === id) {",
            "      task.done = true;",
            "    }",
            "    return task;",
            "  });",
            "}",
            "",
            ...TASKS_SCAFFOLD,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "complete",
            args: [
              [
                { id: 7, title: "Paint door", done: false },
                { id: 8, title: "Oil hinge", done: false },
              ],
              8,
            ],
            expected: [
              { id: 7, title: "Paint door", done: false },
              { id: 8, title: "Oil hinge", done: true },
            ],
            message: "complete should give back every task, with only the chosen one marked done.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "Water plants", done: true }],
            message: "The card should show the watering task as done.",
          },
          {
            type: "value",
            name: "before[1].done",
            expected: false,
            message:
              "The task in the original list should still be not done: change a copy, not the task.",
          },
        ],
        hints: [
          "`map` already builds a new array. The question is what to return for each task.",
          "For the matching task, return `{ ...task, done: true }`: a new object with the change. For every other task, return `task` as it is. Never assign to `task.done`. See the section on copying and [immutability](/reference/immutability).",
          "function complete(tasks, id) {\n  return tasks.map((task) => (task.id === __ ? { ___task, done: ____ } : ____));\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-why-it-helps.mdx"),
      example: {
        files: {
          "main.js": js(
            "const history = [];",
            "let state = { count: 0, items: [] };",
            "",
            "function update(next) {",
            "  history.push(state);",
            "  state = next;",
            "}",
            "",
            "update({ ...state, count: state.count + 1 });",
            'update({ ...state, items: [...state.items, "apple"] });',
            "",
            "console.log(state);",
            "console.log(history[0]); // the first state, untouched",
            "console.log(history[1].items === state.items); // false: items changed",
            "",
            "state = history.pop(); // undo",
            "console.log(state);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "copy-updates",
        type: "blanks",
        prompt:
          "Both functions should return new values and leave their inputs alone. Fill in the blanks: `rename` copies every property of `user` before setting the new name, and `removeItem` keeps every item except the one with that `id`. The program should print `Kai Kira Lima`, then `3 2`.",
        mode: "console",
        starter: { "main.js": updates("{{spread}}", "{{method}}") },
        solution: { "main.js": updates("...", "filter") },
        blanks: [
          { id: "spread", answer: "..." },
          { id: "method", answer: "filter" },
        ],
        wrongExample: { "main.js": updates("", "filter") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Kai Kira Lima\n3 2",
            message:
              "The console should show the old and new names with the city, then the old and new list sizes.",
          },
          {
            type: "call",
            fn: "rename",
            args: [{ name: "Ana", age: 30 }, "Bea"],
            expected: { name: "Bea", age: 30 },
            message:
              "rename should give back a copy of the user with every property kept and the new name.",
          },
          {
            type: "call",
            fn: "removeItem",
            args: [[{ id: 1 }, { id: 2 }], 1],
            expected: [{ id: 2 }],
            message: "removeItem should give back only the items whose id differs.",
          },
        ],
        hints: [
          "One blank copies an object's properties; the other is an array method that keeps only some items.",
          "Spread (`...`) in front of `user` copies its properties into the new object, and `name` after it replaces the copied name. `filter` returns a new array of the items for which the function returns true. See the section on copying and [shallow copy](/reference/shallow-copy).",
          "return { ___user, name: name };\n...\nreturn items.______((item) => item.id !== id);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "louder-copy",
        type: "fix",
        prompt:
          "`louder` should return settings with the volume one higher. The defaults are frozen, so it stops with `TypeError: Cannot assign to read only property 'volume' of object '#<Object>'`. Keep `Object.freeze`, and change `louder` so it returns a new object instead of mutating the one it gets. The program should print `3 4`.",
        mode: "console",
        starter: { "main.js": louder(["  settings.volume += 1;", "  return settings;"]) },
        solution: {
          "main.js": louder(["  return { ...settings, volume: settings.volume + 1 };"]),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "3 4",
            message: "The console should show the unchanged default volume, then the louder one.",
          },
          {
            type: "call",
            fn: "louder",
            args: [{ volume: 7, theme: "light" }],
            expected: { volume: 8, theme: "light" },
            message:
              "louder should give back the settings with the volume one higher and the rest kept.",
          },
          {
            type: "value",
            name: "DEFAULTS.volume",
            expected: 3,
            message: "The frozen defaults should keep their volume.",
          },
        ],
        hints: [
          "Removing the freeze would hide the problem, and the defaults would change. Build something new instead.",
          "Spread the old settings into a new object, then write the new `volume` after the spread so it replaces the copied one. See the section on copying and [immutability](/reference/immutability).",
          "  return { ___settings, volume: settings.______ + 1 };",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "immutability-const",
      prompt: "After `const p = { x: 1 }; p.x = 2;`, what is `p.x`?",
      options: [
        {
          id: "a",
          text: "`2`",
          explanation:
            "Right. const stops p from pointing elsewhere, not the object from changing.",
        },
        {
          id: "b",
          text: "`1`, because p is a const",
          explanation: "No. const locks the variable, not the object's contents.",
        },
        {
          id: "c",
          text: "A TypeError",
          explanation: "No. Only reassigning p itself, as in p = {}, throws.",
        },
        {
          id: "d",
          text: "`undefined`",
          explanation: "No. The property was set to 2.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "immutability-shallow-freeze",
      prompt:
        '`const s = Object.freeze({ tags: [] });` Then `s.tags.push("a");` runs. What happens?',
      options: [
        {
          id: "a",
          text: "It works: the array inside is not frozen",
          explanation: "Right. Object.freeze is shallow; only s's own properties are locked.",
        },
        {
          id: "b",
          text: "A TypeError, because s is frozen",
          explanation: "No. push changes the inner array, which was never frozen.",
        },
        {
          id: "c",
          text: "Nothing happens, silently",
          explanation: "No. The push succeeds and the array grows.",
        },
        {
          id: "d",
          text: "`s.tags` becomes a new array",
          explanation: "No. tags still points at the same array, which now has one item.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "immutability-new-array",
      prompt: "Which line adds `item` to the list without changing `list`?",
      options: [
        {
          id: "a",
          text: "`const next = [...list, item];`",
          explanation: "Right. Spread copies the items into a new array, with item at the end.",
        },
        {
          id: "b",
          text: "`list.push(item);`",
          explanation: "No. push mutates list itself.",
        },
        {
          id: "c",
          text: "`const next = list; next.push(item);`",
          explanation: "No. next and list are the same array, so list changes too.",
        },
        {
          id: "d",
          text: "`list[list.length] = item;`",
          explanation: "No. Assigning to an index mutates the array.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "immutability-spread-override",
      prompt: "What does `const after = { ...task, done: true };` do?",
      options: [
        {
          id: "a",
          text: "Makes a new object with task's properties and done set to true; task is unchanged",
          explanation: "Right. The property written after the spread replaces the copied one.",
        },
        {
          id: "b",
          text: "Sets task.done to true",
          explanation: "No. Only the new object has the change; task keeps its old value.",
        },
        {
          id: "c",
          text: "Makes a deep copy of everything inside task",
          explanation: "No. Spread is shallow: inner objects and arrays are shared.",
        },
        {
          id: "d",
          text: "Freezes task",
          explanation: "No. Spread copies; it does not freeze anything.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "immutability-why",
      prompt: "Code that renders from state never mutates it. Why does that help?",
      options: [
        {
          id: "a",
          text: "A changed part is a new object, so `===` with the old one shows at once what changed",
          explanation:
            "Right. Same object means unchanged, which makes skipping work and undo easy.",
        },
        {
          id: "b",
          text: "It makes the program use less memory",
          explanation: "No. Copies can use a little more memory; the gain is clarity and safety.",
        },
        {
          id: "c",
          text: "Mutated objects cannot be rendered",
          explanation: "No. They can, but changes are harder to notice and old versions are lost.",
        },
        {
          id: "d",
          text: "It turns every object into a frozen one automatically",
          explanation: "No. Nothing is frozen automatically; you choose not to mutate.",
        },
      ],
      correct: ["a"],
    },
  ],
});
