import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "book-index",
  track: "arrays-and-objects",
  title: "Build a book index",
  difficulty: "medium",
  access: "pro",
  concepts: ["objects", "arrays", "nested-data", "bracket-notation", "string-methods"],
  statement: `The index at the back of a book lists each word with the pages it appears on. Write \`buildIndex(pages)\` so it builds one from an array of page texts. Page 1 is \`pages[0]\`.

Return an object with one key per word, in lower case. Each key holds an array of the page numbers where that word appears, smallest first, each page **once**.

\`\`\`js
buildIndex(["The cat sat", "A cat ran", "the end"]);
// {
//   the: [1, 3],
//   cat: [1, 2],
//   sat: [1],
//   a: [2],
//   ran: [2],
//   end: [3],
// }
\`\`\`

Words are made of letters only and are separated by one or more spaces. A page can be empty. The order of the keys does not matter to the tests.`,
  functionName: "buildIndex",
  starter: `function buildIndex(pages) {
  const index = {};
  // 1. Go through the pages, keeping track of each page number.
  // 2. Split each page into words and lower-case them.
  // 3. Add the page number to each word's array, but only once per page.
  return index;
}
`,
  visibleTests: [
    {
      args: [["The cat sat", "A cat ran", "the end"]],
      expected: { the: [1, 3], cat: [1, 2], sat: [1], a: [2], ran: [2], end: [3] },
    },
    { args: [["hello"]], expected: { hello: [1] } },
    { args: [[]], expected: {} },
  ],
  hiddenTests: [
    { args: [["go go go"]], expected: { go: [1] }, label: "a word repeated on one page" },
    { args: [["Sun", "SUN", "sun"]], expected: { sun: [1, 2, 3] }, label: "capitals do not matter" },
    { args: [["", "fox"]], expected: { fox: [2] }, label: "an empty first page" },
    {
      args: [["  lots   of  space  "]],
      expected: { lots: [1], of: [1], space: [1] },
      label: "extra spaces between and around words",
    },
    {
      args: [["red", "blue", "red blue", "red"]],
      expected: { red: [1, 3, 4], blue: [2, 3] },
      label: "words on many pages",
    },
  ],
  solution: `function buildIndex(pages) {
  const index = {};
  pages.forEach((page, i) => {
    const pageNumber = i + 1;
    const words = page.toLowerCase().split(" ");
    for (const word of words) {
      if (word === "") {
        continue;
      }
      if (index[word] === undefined) {
        index[word] = [];
      }
      const list = index[word];
      if (list[list.length - 1] !== pageNumber) {
        list.push(pageNumber);
      }
    }
  });
  return index;
}
`,
  explanation: `The index is **nested data**: an object whose values are arrays. Each new word needs its array created before anything can be pushed onto it, which is what the \`undefined\` check does.

Three details keep it right:

- \`split(" ")\` turns runs of spaces into empty strings (\`"a  b"\` gives \`["a", "", "b"]\`), so empty words are skipped.
- Lower-casing the whole page first makes \`"Sun"\` and \`"sun"\` the same key.
- Pages are visited in order, so a page number already in a word's array can only be its **last** item. Checking the last item stops a word that appears twice on one page from listing that page twice.`,
  alternative: {
    code: `function buildIndex(pages) {
  const index = new Map();
  pages.forEach((page, i) => {
    for (const word of page.toLowerCase().split(" ")) {
      if (word === "") {
        continue;
      }
      if (!index.has(word)) {
        index.set(word, new Set());
      }
      index.get(word).add(i + 1);
    }
  });
  const result = {};
  for (const [word, pageSet] of index) {
    result[word] = [...pageSet];
  }
  return result;
}
`,
    note: "A Map of Sets: the Set ignores a page number it already holds, so no last-item check is needed. A Map is also safe for any word, even one such as \"constructor\" that a plain object already has a property for. The last loop turns it into the plain object the tests expect.",
  },
});
