import { defineLesson, mdx } from "@/lib/content/define";

const safeCityData =
  'const people = [\n  { name: "Ines", address: { city: "Porto" } },\n  { name: "Tomas" },\n  { name: "Wen", address: { city: "Taipei" } },\n];\n\n// Write cityOf(person) below.\n';
const safeCityLoop =
  "\nfor (const person of people) {\n  console.log(`${person.name}: ${cityOf(person)}`);\n}\n";

const playerStart =
  'import { render } from "hoist/card";\n\nconst player = { name: "Kiri", stats: { lives: 0 } };\n\n// Write toCard(profile) below.\n';
const playerEnd = "\nrender(toCard(player));\n";

const settingsStarter =
  'const settings = { theme: "dark", volume: 0 };\nsettings.volume {{keepZero}} 70;\nsettings.language {{fillMissing}} "en";\n\nconst handlers = {\n  onSave() {\n    console.log("Saved");\n  },\n};\nhandlers.onSave?.();\nhandlers.onLoad{{optionalCall}}();\n\nconsole.log(settings.volume, settings.language);\n';

const shipToStart =
  'const orders = [\n  { id: 1, customer: { name: "Ama", address: { city: "Accra" } } },\n  { id: 2, customer: { name: "Leo" } },\n  { id: 3 },\n];\n\nfunction shipTo(order) {\n  return ';
const shipToEnd =
  ' ?? "Collect in store";\n}\n\nfor (const order of orders) {\n  console.log(`Order ${order.id}: ${shipTo(order)}`);\n}\n';

const orNullish =
  'const settings = { volume: 0, nickname: "", theme: null };\nconsole.log(settings.volume || 50);\nconsole.log(settings.volume ?? 50);\nconsole.log(`[${settings.nickname ?? "Guest"}]`);\nconsole.log(`[${settings.nickname || "Guest"}]`);\nconsole.log(settings.theme ?? "light");\n';

export default defineLesson({
  slug: "optional-chaining-and-nullish",
  track: "modern-javascript",
  title: "Optional chaining and nullish coalescing",
  summary:
    "Read past missing data with ?., give missing values a fallback with ?? instead of ||, store defaults with ??=, and call functions that may not be there.",
  minutes: 25,
  access: "pro",
  concepts: ["optional-chaining", "nullish-coalescing", "default-values", "null-and-undefined"],
  glossary: ["optional-chaining", "nullish-coalescing", "nullish-assignment"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-optional-chaining.mdx"),
      example: {
        files: {
          "main.js":
            'const users = [\n  { name: "Ines", address: { city: "Porto" } },\n  { name: "Tomas" },\n];\n\nfor (const user of users) {\n  console.log(user.name, user.address?.city);\n}\n\nconst key = "city";\nconsole.log(users[0].address?.[key]);\nconsole.log(users[1].address?.city.length);\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "safe-city",
        type: "code",
        prompt:
          "Not everyone in `people` has an address. Write a function `cityOf(person)` that returns the person's city, or `undefined` when there is no address. It should not throw even when `person` itself is `null` or `undefined`. Use optional chaining. The loop then prints `Tomas: undefined` for the person without an address.",
        mode: "console",
        starter: { "main.js": safeCityData + safeCityLoop },
        solution: {
          "main.js":
            safeCityData +
            "function cityOf(person) {\n  return person?.address?.city;\n}\n" +
            safeCityLoop,
        },
        wrongExample: {
          "main.js":
            safeCityData +
            "function cityOf(person) {\n  return person.address.city;\n}\n" +
            safeCityLoop,
        },
        checks: [
          {
            type: "call",
            fn: "cityOf",
            args: [{ name: "Ines", address: { city: "Porto" } }],
            expected: "Porto",
            message: "cityOf should return the city of a person who has an address.",
          },
          {
            type: "call",
            fn: "cityOf",
            args: [{ name: "Tomas" }],
            message: "cityOf should return undefined, without an error, when there is no address.",
          },
          {
            type: "call",
            fn: "cityOf",
            args: [null],
            message: "cityOf should return undefined, without an error, when person is null.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "?." },
            message: "Read past the missing parts with optional chaining, ?.",
          },
        ],
        hints: [
          "Which values in `person.address.city` can be missing? Each of them needs protecting.",
          "`a?.b` gives undefined when `a` is null or undefined, instead of throwing. See the section on optional chaining and [optional chaining](/reference/optional-chaining).",
          "function cityOf(person) {\n  return person__address__city;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-nullish-coalescing.mdx"),
      example: {
        files: {
          "main.js":
            'const settings = { volume: 0, nickname: "" };\nconsole.log(settings.volume || 50, settings.volume ?? 50);\nconsole.log(`[${settings.nickname || "Guest"}]`, `[${settings.nickname ?? "Guest"}]`);\nconsole.log(settings.theme ?? "light");\n\nconst user = { name: "Tomas" };\nconsole.log(user.address?.city ?? "Unknown city");\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "or-versus-nullish",
        type: "predict",
        prompt:
          "The settings hold a volume of 0, an empty nickname and no theme. Pick what the program prints. The square brackets show where an empty string would be.",
        mode: "console",
        starter: { "main.js": orNullish },
        solution: { "main.js": orNullish },
        answer: "50\n0\n[]\n[Guest]\nlight",
        answerMode: "choose",
        options: [
          "50\n0\n[]\n[Guest]\nlight",
          "0\n0\n[]\n[]\nlight",
          "50\n50\n[Guest]\n[Guest]\nlight",
          "50\n0\n[Guest]\n[Guest]\nlight",
        ],
        wrongAnswer: "50\n0\n[Guest]\n[Guest]\nlight",
        hints: [
          "Go line by line and ask: is the left side missing, or only falsy?",
          "`||` replaces every falsy value: 0, empty text, false, null and undefined. `??` replaces only null and undefined. See the section on nullish coalescing and [nullish coalescing](/reference/nullish-coalescing).",
          "__\n0\n[_]\n[_____]\nlight",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "player-card",
        type: "code",
        prompt:
          "Write a function `toCard(profile)` that returns an object for a player card with three fields. `title`: the profile's `name`, or `New player` when it has none. `lives`: `profile.stats.lives`, or `3` when there are no stats or no lives; a player with `0` lives must keep `0`. `team`: the `name` of `profile.team`, or `No team`. Some profiles have no `stats` or no `team` at all. The card shows Kiri with 0 lives.",
        mode: "canvas",
        starter: { "main.js": playerStart + playerEnd },
        solution: {
          "main.js":
            playerStart +
            'function toCard(profile) {\n  return {\n    title: profile.name ?? "New player",\n    lives: profile.stats?.lives ?? 3,\n    team: profile.team?.name ?? "No team",\n  };\n}\n' +
            playerEnd,
        },
        wrongExample: {
          "main.js":
            playerStart +
            'function toCard(profile) {\n  return {\n    title: profile.name || "New player",\n    lives: profile.stats?.lives || 3,\n    team: profile.team?.name || "No team",\n  };\n}\n' +
            playerEnd,
        },
        checks: [
          {
            type: "call",
            fn: "toCard",
            args: [{ name: "Ren", stats: { lives: 2 }, team: { name: "Owls" } }],
            expected: { title: "Ren", lives: 2, team: "Owls" },
            message:
              "With every field present, toCard should copy the name, the lives and the team's name.",
          },
          {
            type: "call",
            fn: "toCard",
            args: [{}],
            expected: { title: "New player", lives: 3, team: "No team" },
            message: "An empty profile should get all three fallbacks, without an error.",
          },
          {
            type: "call",
            fn: "toCard",
            args: [{ name: "Kiri", stats: { lives: 0 } }],
            expected: { title: "Kiri", lives: 0, team: "No team" },
            message: "A player with 0 lives should keep 0; only missing lives fall back to 3.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "Kiri", lives: 0 }],
            message: "The card should show Kiri and the number of lives Kiri really has.",
          },
        ],
        hints: [
          "Each field is one expression: read the value safely, then give a fallback.",
          "`?.` reads past a missing `stats` or `team`; `??` gives the fallback only for null or undefined, so 0 survives. See the section on nullish coalescing and [nullish coalescing](/reference/nullish-coalescing).",
          'function toCard(profile) {\n  return {\n    title: profile.name __ "New player",\n    lives: profile.stats__lives __ 3,\n    team: profile.team__name __ "No team",\n  };\n}',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-assigning-defaults.mdx"),
      example: {
        files: {
          "main.js":
            'const settings = { theme: "dark", volume: 0 };\nsettings.volume ??= 70;\nsettings.language ??= "en";\nconsole.log(settings);\n\nconst handlers = {\n  onSave() {\n    console.log("Saved");\n  },\n};\nhandlers.onSave?.();\nhandlers.onLoad?.();\nconsole.log("Done");\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "fill-settings",
        type: "blanks",
        prompt:
          "Fill in the blanks. The volume of `0` is a real choice and must stay `0`. The missing language should become `en`. `handlers` has no `onLoad`, so calling it must do nothing instead of throwing. The program should print `Saved` and then `0 en`.",
        mode: "console",
        starter: { "main.js": settingsStarter },
        solution: {
          "main.js": settingsStarter
            .replace("{{keepZero}}", "??=")
            .replace("{{fillMissing}}", "??=")
            .replace("{{optionalCall}}", "?."),
        },
        blanks: [
          { id: "keepZero", answer: "??=" },
          { id: "fillMissing", answer: "??=" },
          { id: "optionalCall", answer: "?." },
        ],
        wrongExample: {
          "main.js": settingsStarter
            .replace("{{keepZero}}", "||=")
            .replace("{{fillMissing}}", "??=")
            .replace("{{optionalCall}}", "?."),
        },
        checks: [
          {
            type: "value",
            name: "settings",
            expected: { theme: "dark", volume: 0, language: "en" },
            message: "settings should keep its volume of 0 and gain the language en.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Saved\n0 en",
            message: "The console should show the save message, then the volume and the language.",
          },
        ],
        hints: [
          "Two blanks assign a default; one blank makes a call safe.",
          "`??=` assigns only when the property is null or undefined. `?.()` calls a function only if it exists. See the section on assigning defaults and [nullish assignment](/reference/nullish-assignment).",
          'settings.volume ___ 70;\nsettings.language ___ "en";\nhandlers.onLoad__();',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ship-to",
        type: "fix",
        prompt:
          "`shipTo(order)` should return the customer's city, or `Collect in store` when there is none. The first order works, but the program stops at the second one with a TypeError. Fix `shipTo` so every order gets a line: `Order 2: Collect in store` and `Order 3: Collect in store`.",
        mode: "console",
        starter: { "main.js": shipToStart + "order.customer.address.city" + shipToEnd },
        solution: { "main.js": shipToStart + "order.customer?.address?.city" + shipToEnd },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Order 1: Accra\nOrder 2: Collect in store\nOrder 3: Collect in store",
            message: "The console should show one line per order, with a city or the fallback.",
          },
          {
            type: "call",
            fn: "shipTo",
            args: [{ id: 4 }],
            expected: "Collect in store",
            message: "An order with no customer at all should get the fallback.",
          },
          {
            type: "call",
            fn: "shipTo",
            args: [{ id: 5, customer: { address: { city: "Lima" } } }],
            expected: "Lima",
            message: "An order whose customer has an address should still get its city.",
          },
        ],
        hints: [
          "Order 2 has a customer but no address. Order 3 has no customer. Which dots read from something missing?",
          "Every dot that may follow a missing value needs to be `?.`. One `?.` is not enough when two parts can be missing. See the section on optional chaining and [optional chaining](/reference/optional-chaining).",
          'return order.customer__address__city ?? "Collect in store";',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "chain-result",
      prompt: '`const user = { name: "Ines" };` What is `user.address?.city`?',
      options: [
        {
          id: "a",
          text: "`undefined`",
          explanation: "Right. address is undefined, so the chain stops there and gives undefined.",
        },
        {
          id: "b",
          text: "A TypeError",
          explanation: "No. That is what `user.address.city` does. `?.` prevents it.",
        },
        {
          id: "c",
          text: "`null`",
          explanation: "No. A stopped chain always gives undefined, never null.",
        },
        {
          id: "d",
          text: '`""`',
          explanation: "No. Optional chaining does not invent an empty string.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "zero-nullish",
      prompt: "What is `0 ?? 5`?",
      options: [
        {
          id: "a",
          text: "`0`",
          explanation: "Right. 0 is falsy but not nullish, so ?? keeps it.",
        },
        {
          id: "b",
          text: "`5`",
          explanation: "No. That is what `0 || 5` gives. ?? only replaces null and undefined.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. ?? always gives one of its two sides.",
        },
        {
          id: "d",
          text: "`true`",
          explanation: "No. ?? gives a value, not a comparison.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "which-are-nullish",
      prompt: "For which left-hand values does `??` use its right side?",
      options: [
        {
          id: "a",
          text: "`null` and `undefined` only",
          explanation: "Right. These are the two nullish values.",
        },
        {
          id: "b",
          text: 'Every falsy value: `0`, `""`, `false`, `null`, `undefined`',
          explanation: "No. That is the rule for ||.",
        },
        {
          id: "c",
          text: "`undefined` only",
          explanation: "No. null counts as missing too.",
        },
        {
          id: "d",
          text: "`false` only",
          explanation: "No. false is kept by ??, because it is a real value.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "optional-call",
      prompt: "When does `handlers.onLoad?.()` skip the call?",
      options: [
        {
          id: "a",
          text: "When `handlers.onLoad` is null or undefined",
          explanation: "Right. Then the call is skipped and the expression gives undefined.",
        },
        {
          id: "b",
          text: "When `onLoad` returns undefined",
          explanation:
            "No. The check happens before the call, on the function itself, not on its result.",
        },
        {
          id: "c",
          text: "When `onLoad` throws an error",
          explanation: "No. `?.` does not catch errors. A function that throws still throws.",
        },
        {
          id: "d",
          text: "Never; it always calls `onLoad`",
          explanation: "No. Skipping a missing function is the whole point of `?.()`.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "nullish-assign-zero",
      prompt:
        "`const settings = { volume: 0 };` What is `settings.volume` after `settings.volume ??= 70;`?",
      options: [
        {
          id: "a",
          text: "`0`",
          explanation:
            "Right. ??= assigns only when the value is null or undefined, and 0 is neither.",
        },
        {
          id: "b",
          text: "`70`",
          explanation: "No. That is what `||=` would do, because 0 is falsy.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. ??= never removes a value.",
        },
        {
          id: "d",
          text: "A TypeError, because settings is a const",
          explanation: "No. const stops you replacing the object, not changing its properties.",
        },
      ],
      correct: ["a"],
    },
  ],
});
