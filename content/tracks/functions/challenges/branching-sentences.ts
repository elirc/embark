import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "branching-sentences",
  track: "functions",
  title: "Branching sentences",
  difficulty: "hard",
  access: "pro",
  concepts: ["functions", "closures", "higher-order-functions", "pure-functions"],
  statement: `Write \`collect(text)\`, which builds a sentence one word at a time. It returns a function, the **collector**, that remembers \`text\`:

- Called with a word, the collector returns a **new** collector that holds the text with the word added. Put a space between them, unless the text so far is empty.
- Called with nothing, the collector returns the text it holds.

\`\`\`js
const start = collect("");
start("Rain")("again")(); // "Rain again"
\`\`\`

A collector never changes. Adding a word gives you a new collector and leaves the old one as it was, so one start can be reused for different endings.

The starter includes \`twoEndings(start, endA, endB)\`, which builds one shared collector from \`start\` and finishes it twice. The tests call \`twoEndings\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`twoEndings("I like", "tea", "rain")\` | \`"I like tea / I like rain"\` |
| \`twoEndings("", "yes", "no")\` | \`"yes / no"\` |`,
  functionName: "twoEndings",
  starter: `function collect(text) {
  return function (word) {
    // Called with nothing (word is undefined): give back the text.
    // Called with a word: give back a NEW collector holding the longer text.
    return text;
  };
}

// The tests call twoEndings. Leave it as it is.
function twoEndings(start, endA, endB) {
  const shared = collect("")(start);
  return \`\${shared(endA)()} / \${shared(endB)()}\`;
}
`,
  visibleTests: [
    { args: ["I like", "tea", "rain"], expected: "I like tea / I like rain" },
    { args: ["", "yes", "no"], expected: "yes / no" },
  ],
  hiddenTests: [
    {
      args: ["Turn", "left", "right"],
      expected: "Turn left / Turn right",
      label: "a one-word start",
    },
    {
      args: ["The kettle is", "cold", "boiling"],
      expected: "The kettle is cold / The kettle is boiling",
      label: "a longer start",
    },
    {
      args: ["We", "won", "won"],
      expected: "We won / We won",
      label: "the same ending twice",
    },
    {
      args: ["Count to", "3", "10"],
      expected: "Count to 3 / Count to 10",
      label: "endings with digits",
    },
  ],
  solution: `function collect(text) {
  return function (word) {
    if (word === undefined) {
      return text;
    }
    if (text === "") {
      return collect(word);
    }
    return collect(\`\${text} \${word}\`);
  };
}

// The tests call twoEndings. Leave it as it is.
function twoEndings(start, endA, endB) {
  const shared = collect("")(start);
  return \`\${shared(endA)()} / \${shared(endB)()}\`;
}
`,
  explanation: `Each collector is a **closure** over its own \`text\`. Calling \`collect\` again with the longer text makes a brand-new closure, so the old collector keeps the text it had. That is what lets \`shared\` be finished twice: \`shared("tea")\` and \`shared("rain")\` both start from \`"I like"\`.

Compare the tempting version that changes a variable instead:

\`\`\`js
let saved = text;
return function add(word) {
  if (word === undefined) return saved;
  saved = saved + " " + word; // changes the shared text
  return add;
};
\`\`\`

Here \`shared("tea")\` changes the text that \`shared\` holds, so the second ending becomes \`"I like tea rain"\`. Never changing a value, and making a new one instead, is the idea behind pure functions, and it is what makes values safe to share.

A missing argument arrives as \`undefined\`, which is how the collector tells "add a word" from "give me the text".`,
  alternative: {
    code: `const collect = (text) => (word) => {
  if (word === undefined) {
    return text;
  }
  return collect(text === "" ? word : text + " " + word);
};

// The tests call twoEndings. Leave it as it is.
function twoEndings(start, endA, endB) {
  const shared = collect("")(start);
  return \`\${shared(endA)()} / \${shared(endB)()}\`;
}
`,
    note: "The same collector with arrow functions: collect takes the text and returns an arrow that takes the word. The conditional operator chooses between the word alone and the text plus a space plus the word.",
  },
});
