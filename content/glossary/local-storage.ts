import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "local-storage",
  title: "localStorage",
  definition:
    "A small store the browser keeps for each website, holding pairs of a key and a value, both strings. `setItem(key, value)` saves, `getItem(key)` reads (or gives `null`), `removeItem(key)` deletes one key and `clear()` deletes them all. What is saved survives reloads, which gives a page [persistence](/reference/persistence). Store objects and arrays as JSON text.",
  example: {
    files: {
      "main.js":
        'localStorage.setItem("level", 4);\nconsole.log(localStorage.getItem("level"), typeof localStorage.getItem("level"));\nlocalStorage.setItem("player", JSON.stringify({ name: "Ada", stars: 3 }));\nconst player = JSON.parse(localStorage.getItem("player"));\nconsole.log(player.stars + 1);\nconsole.log(localStorage.getItem("missing"));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Saving an object directly, which stores the text `"[object Object]"`. Use `JSON.stringify` on the way in and `JSON.parse` on the way out.',
    "Doing sums with a value you read back. It is a string; convert it with `Number()`.",
    "Checking for `undefined` instead of `null` when a key has nothing saved.",
    "Keeping passwords or other secrets there. Anyone using the same browser can read them.",
  ],
  lessons: ["the-dom/local-storage"],
});
