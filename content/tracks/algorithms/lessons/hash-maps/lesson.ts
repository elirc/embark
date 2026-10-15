import { defineLesson, mdx, text } from "@/lib/content/define";

const js = (name: string) => ({ "main.js": text(`code/${name}.js`) });
const metered = (name: string) => ({
  "main.js": text(`code/${name}.js`),
  "meter.js": text("code/meter.js"),
});

export default defineLesson({
  slug: "hash-maps",
  track: "algorithms",
  title: "Hash maps for counting and lookup",
  summary:
    "Replace searches inside loops with constant-time Map lookups: count characters, find the first unique one, solve two-sum on unsorted arrays, and group anagrams under a shared key.",
  minutes: 25,
  access: "pro",
  concepts: ["hash-maps", "map", "frequency-count", "grouping", "big-o"],
  glossary: ["hash-map", "anagram"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-lookups.mdx"),
      example: { files: js("example-count"), mode: "console", visualize: true },
    },
    {
      kind: "exercise",
      exercise: {
        id: "map-basics",
        type: "predict",
        prompt:
          "Before you lean on a Map, check how it behaves. Read the program and type the four lines it prints. Watch what happens when a key is set twice, and when a key is missing.",
        mode: "console",
        starter: js("predict"),
        solution: js("predict"),
        answer: "2\n3\n0\nfalse",
        wrongAnswer: "3\n1\nundefined\nfalse",
        hints: [
          "Setting a key that is already there replaces its value; it does not add a second entry.",
          '`size` counts keys, `get` of a missing key gives `undefined` (so `?? 0` steps in), and the number `1` is a different key from the text `"a"`. See the section on lookups and [hash map](/reference/hash-map).',
          "_\n3\n_\nfalse",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "first-unique",
        type: "code",
        prompt:
          'Write `firstUnique(text)`: the index of the first character that appears exactly once in the whole text, or `-1` if there is none. In `"swiss"`, `s` repeats, so the answer is `1`, the `w`. Use two passes: first count every character in a Map, then walk the text again and look each one up.',
        mode: "console",
        starter: js("unique-starter"),
        solution: js("unique-solution"),
        wrongExample: js("unique-wrong"),
        checks: [
          {
            type: "call",
            fn: "firstUnique",
            args: ["swiss"],
            expected: 1,
            message:
              "firstUnique should give back the index of the first character that appears only once in the whole text.",
          },
          {
            type: "call",
            fn: "firstUnique",
            args: ["teeter"],
            expected: 5,
            message: "The unique character can be the very last one.",
          },
          {
            type: "call",
            fn: "firstUnique",
            args: ["abcab"],
            expected: 2,
            message: "Characters that repeat later in the text are not unique.",
          },
          {
            type: "call",
            fn: "firstUnique",
            args: ["aabb"],
            expected: -1,
            message: "When every character repeats, firstUnique should give back -1.",
          },
          {
            type: "call",
            fn: "firstUnique",
            args: ["z"],
            expected: 0,
            message: "A single character is unique, at index 0.",
          },
          {
            type: "call",
            fn: "firstUnique",
            args: [""],
            expected: -1,
            message: "An empty string has no characters, so the answer is -1.",
          },
        ],
        hints: [
          "You cannot know whether a character is unique until you have seen the whole text. Count first, decide second.",
          "Fill the Map with `counts.set(ch, (counts.get(ch) ?? 0) + 1)`. In the second loop, the first index whose character has count 1 is the answer. See the section on lookups and [hash map](/reference/hash-map).",
          "const counts = new Map();\nfor (const ch of text) {\n  counts.set(ch, (counts.get(ch) ?? 0) + _);\n}\nfor (let i = 0; i < text.length; i++) {\n  if (counts.get(text[_]) === 1) {\n    return _;\n  }\n}\nreturn __;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-partners.mdx"),
      example: { files: js("example-two-sum"), mode: "console", visualize: true },
    },
    {
      kind: "exercise",
      exercise: {
        id: "two-sum-map",
        type: "code",
        prompt:
          "Write `twoSum(nums, target)` for an **unsorted** array: give back `[i, j]`, the indexes of two different items that add up to `target`, with `i` before `j`, or `null` when there is none. Use a Map from each number seen so far to its index. The speed test counts how many items your function reads from 200 numbers; checking every pair reads tens of thousands.",
        mode: "console",
        starter: metered("two-sum-starter"),
        solution: metered("two-sum-solution"),
        wrongExample: metered("two-sum-wrong"),
        checks: [
          {
            type: "call",
            fn: "twoSum",
            args: [[7, 2, 9, 4], 13],
            expected: [2, 3],
            message:
              "twoSum should give back the indexes of the two numbers, the earlier index first.",
          },
          {
            type: "call",
            fn: "twoSum",
            args: [[10, 1, 6, 3], 9],
            expected: [2, 3],
            message: "The array is not sorted, so the pair can be anywhere.",
          },
          {
            type: "call",
            fn: "twoSum",
            args: [[3, 3], 6],
            expected: [0, 1],
            message: "Two equal numbers at different positions make a pair.",
          },
          {
            type: "call",
            fn: "twoSum",
            args: [[5, -2, 8], 3],
            expected: [0, 1],
            message: "Negative numbers should work too.",
          },
          {
            type: "call",
            fn: "twoSum",
            args: [[4], 8],
            expected: null,
            message: "A number cannot pair with itself, so one 4 with target 8 gives null.",
          },
          {
            type: "call",
            fn: "twoSum",
            args: [[1, 2, 3], 7],
            expected: null,
            message: "When no pair adds up to the target, twoSum should give back null.",
          },
          {
            type: "call",
            fn: "twoSum",
            args: [[], 1],
            expected: null,
            message: "An empty array has no pairs, so the answer is null.",
          },
          {
            type: "value",
            name: "fastEnough",
            expected: true,
            message:
              "On 200 numbers, twoSum should read at most 1,000 items: look each partner up in the Map instead of checking every pair. The console shows the count.",
          },
        ],
        hints: [
          "For each number, work out the partner it needs: `target - nums[i]`. Have you stored that partner already?",
          "Check the Map with `has` before you store the current number with `set(nums[i], i)`, so a number never pairs with itself. `get(partner)` gives the earlier index. See the section on finding partners and [hash map](/reference/hash-map).",
          "const indexOf = new Map();\nfor (let i = 0; i < nums.length; i++) {\n  const partner = target - nums[_];\n  if (indexOf.has(_______)) {\n    return [indexOf.get(partner), _];\n  }\n  indexOf.set(nums[i], _);\n}\nreturn null;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-grouping.mdx"),
      example: { files: js("example-group"), mode: "console" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "anagram-groups",
        type: "fix",
        prompt:
          "`groupAnagrams(words)` should put words made of the same letters into one group. Instead, every word ends up alone in its own group. The idea is right; one detail of the key is wrong. Fix it.",
        mode: "console",
        starter: js("group-starter"),
        solution: js("group-solution"),
        wrongExample: js("group-wrong"),
        checks: [
          {
            type: "call",
            fn: "groupAnagrams",
            args: [["tea", "eat", "tan", "ate", "nat", "bat"]],
            expected: [["tea", "eat", "ate"], ["tan", "nat"], ["bat"]],
            message:
              "Words with the same letters should share a group, with groups in the order they first appear.",
          },
          {
            type: "call",
            fn: "groupAnagrams",
            args: [["ab", "ba", "ab"]],
            expected: [["ab", "ba", "ab"]],
            message: "Repeated words belong in the same group as their anagrams.",
          },
          {
            type: "call",
            fn: "groupAnagrams",
            args: [["solo"]],
            expected: [["solo"]],
            message: "A single word makes a single group.",
          },
          {
            type: "call",
            fn: "groupAnagrams",
            args: [[]],
            expected: [],
            message: "No words means no groups.",
          },
        ],
        hints: [
          "Log `groups.size` after the loop. Why does `groups.has(key)` never find an earlier key?",
          "A Map compares keys like `===`: two arrays with the same letters are still different objects. Turn the sorted letters into text. See the section on grouping and [anagram](/reference/anagram).",
          'const key = [...word].sort().____("");',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "most-frequent",
        type: "blanks",
        prompt:
          "`mostFrequent(words)` counts the words in a Map, then walks the Map's entries to find the word with the highest count. On a tie, the word seen first must win, and no words gives `null`. Fill in the Map method that reads a count, what the second loop walks over, and the comparison that keeps the first word on a tie.",
        mode: "console",
        starter: js("frequent-blanks"),
        solution: js("frequent-solution"),
        blanks: [
          { id: "read", answer: "get" },
          { id: "source", answer: "counts", accept: ["counts.entries()"] },
          { id: "compare", answer: ">" },
        ],
        wrongExample: js("frequent-wrong"),
        checks: [
          {
            type: "call",
            fn: "mostFrequent",
            args: [["oak", "elm", "oak", "ash", "elm", "oak"]],
            expected: "oak",
            message: "mostFrequent should give back the word with the highest count.",
          },
          {
            type: "call",
            fn: "mostFrequent",
            args: [["ash", "elm"]],
            expected: "ash",
            message: "On a tie, the word seen first should win.",
          },
          {
            type: "call",
            fn: "mostFrequent",
            args: [["elm", "ash", "ash", "elm", "fir"]],
            expected: "elm",
            message: "On a tie for the highest count, the earlier word should still win.",
          },
          {
            type: "call",
            fn: "mostFrequent",
            args: [["fir", "fir", "fir"]],
            expected: "fir",
            message: "When every word is the same, that word is the answer.",
          },
          {
            type: "call",
            fn: "mostFrequent",
            args: [[]],
            expected: null,
            message: "With no words, mostFrequent should give back null.",
          },
        ],
        hints: [
          "Reading a value from a Map uses the same method as in the vote counter. A `for...of` over a Map gives `[key, value]` pairs in the order keys were added.",
          "Only a count strictly bigger than `bestCount` should replace the best word; an equal count must not. See the section on lookups and [frequency count](/reference/frequency-count).",
          "counts.set(word, (counts.___(word) ?? 0) + 1);\nfor (const [word, count] of ______) {\n  if (count _ bestCount) {",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "hidden-loop",
      prompt: "Why is `if (seen.includes(x))` inside a loop over `n` items usually O(n²)?",
      options: [
        {
          id: "a",
          text: "`includes` walks the array item by item, so it is a loop inside the loop",
          explanation: "Right. A Map's `has` answers the same question in constant time.",
        },
        {
          id: "b",
          text: "Because `if` statements are slow",
          explanation: "No. The `if` is one step; the search inside it is the cost.",
        },
        {
          id: "c",
          text: "It is not; `includes` takes one step",
          explanation: "No. It looks like one step in the code, but it checks items one by one.",
        },
        {
          id: "d",
          text: "Because `includes` sorts the array first",
          explanation:
            "No. It does not sort; it compares items from the start until it finds a match.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-cost",
      prompt: "What does a Map trade to make lookups O(1)?",
      options: [
        {
          id: "a",
          text: "Extra memory: up to one entry per item",
          explanation: "Right. You spend memory to save time.",
        },
        {
          id: "b",
          text: "Correctness: it sometimes gives back the wrong value",
          explanation: "No. A Map always finds the right value for a key.",
        },
        {
          id: "c",
          text: "Order: keys come back in random order",
          explanation: "No. A Map keeps keys in the order they were first added.",
        },
        {
          id: "d",
          text: "Nothing; it is better in every way",
          explanation:
            "No. Building the Map takes a pass and memory; for one lookup, a search is fine.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "check-before-store",
      prompt:
        "In the Map version of two-sum, why look up the partner before storing the current number?",
      options: [
        {
          id: "a",
          text: "So a number never pairs with itself, as a single 4 with target 8 would",
          explanation: "Right. When you look up, only earlier numbers are in the Map.",
        },
        {
          id: "b",
          text: "Because `set` must always come last in a loop",
          explanation: "No. The order is chosen for this problem, not required by the Map.",
        },
        {
          id: "c",
          text: "To keep the Map sorted",
          explanation: "No. A Map keeps insertion order; it never sorts.",
        },
        {
          id: "d",
          text: "It makes no difference",
          explanation: "No. Storing first lets the 4 find itself and report the pair [0, 0].",
        },
      ],
      correct: ["a"],
    },
    {
      id: "anagram-key",
      prompt: 'Which key puts `"listen"` and `"silent"` in the same group?',
      options: [
        {
          id: "a",
          text: '`[...word].sort().join("")`',
          explanation: 'Right. Both become `"eilnst"`, and equal text keys match in a Map.',
        },
        {
          id: "b",
          text: "`[...word].sort()`",
          explanation:
            "No. Each call makes a new array, and a Map compares arrays by identity, not contents.",
        },
        {
          id: "c",
          text: "`word.length`",
          explanation: "No. Every six-letter word would share that group, anagram or not.",
        },
        {
          id: "d",
          text: "`word[0]`",
          explanation:
            "No. `l` and `s` differ, and words sharing a first letter are not always anagrams.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-or-pointers",
      prompt:
        "You need two items that add up to a target in a large unsorted array. Which plan is O(n)?",
      options: [
        {
          id: "a",
          text: "One pass with a Map of numbers already seen",
          explanation: "Right. One lookup and one insert per number.",
        },
        {
          id: "b",
          text: "Sort it, then use two pointers",
          explanation: "No. Sorting alone costs more than O(n), and it loses the original indexes.",
        },
        {
          id: "c",
          text: "For each item, call `includes` to look for its partner",
          explanation: "No. `includes` is a hidden loop, so this is O(n²).",
        },
        {
          id: "d",
          text: "Check every pair with two nested loops",
          explanation: "No. That is the O(n²) brute force.",
        },
      ],
      correct: ["a"],
    },
  ],
});
