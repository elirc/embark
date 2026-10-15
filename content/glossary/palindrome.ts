import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "palindrome",
  title: "Palindrome",
  definition:
    'A word, phrase or sequence that reads the same from both ends, such as "level" or `[1, 2, 1]`. Check one with [two pointers](/reference/two-pointers): compare the first and last items and step inwards until they meet.',
  example: {
    files: {
      "main.js":
        'function isPalindrome(text) {\n  let left = 0;\n  let right = text.length - 1;\n  while (left < right) {\n    if (text[left] !== text[right]) return false;\n    left++;\n    right--;\n  }\n  return true;\n}\n\nconsole.log(isPalindrome("rotor"), isPalindrome("rotary"));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Forgetting to decide about capitals and spaces before comparing, so "Never odd or even" fails.',
  ],
  lessons: ["algorithms/two-pointers-and-sliding-windows"],
});
