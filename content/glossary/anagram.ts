import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "anagram",
  title: "Anagram",
  definition:
    'A word made of exactly the same letters as another, in a different order, such as "listen" and "silent". Two words are anagrams when their sorted letters match, or when their [frequency counts](/reference/frequency-count) of letters match.',
  example: {
    files: {
      "main.js":
        'const keyOf = (word) => [...word].sort().join("");\nconsole.log(keyOf("listen"), keyOf("silent"));\nconsole.log(keyOf("listen") === keyOf("silent"));\nconsole.log(keyOf("listen") === keyOf("lists"));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Comparing only the lengths or the sets of letters, so "aab" and "abb" look like anagrams.',
  ],
  lessons: ["algorithms/string-and-array-patterns", "algorithms/hash-maps"],
});
