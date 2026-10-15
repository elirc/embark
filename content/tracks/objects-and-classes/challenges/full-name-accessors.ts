import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call rename. Leave it as it is.
// It makes a contact, then sets fullName to each text in turn and records
// [first, last, fullName] after each change, or the error if one was thrown.
function rename(first, last, newNames) {
  const contact = new Contact(first, last);
  const seen = [[contact.first, contact.last, contact.fullName]];
  for (const text of newNames) {
    try {
      contact.fullName = text;
      seen.push([contact.first, contact.last, contact.fullName]);
    } catch (error) {
      seen.push(\`\${error.name}: \${error.message}\`);
    }
  }
  return seen;
}
`;

export default defineChallenge({
  id: "full-name-accessors",
  track: "objects-and-classes",
  title: "A full name you can set",
  difficulty: "easy",
  access: "pro",
  concepts: ["getters", "setters", "classes", "range-error", "string-methods"],
  statement: `An address book stores each contact's \`first\` and \`last\` name separately, but forms show one box for the full name. A **getter and setter pair** lets \`fullName\` look like one property while it reads and writes the two real ones.

Finish the \`Contact\` class:

- \`get fullName\` returns \`first\` and \`last\` joined with a space, or just \`first\` when \`last\` is empty.
- \`set fullName(text)\` removes spaces at both ends of \`text\`, then splits it at the **first** space: \`first\` is the part before it, and \`last\` is the rest, with any extra spaces at its start removed. With no space, \`last\` is \`""\`.
- If the text is empty after removing the spaces, throw a \`RangeError\` with the message \`"A name cannot be empty"\` and change nothing.

\`\`\`js
const contact = new Contact("Ada", "Byron");
contact.fullName = "Ada King Lovelace";
contact.first;    // "Ada"
contact.last;     // "King Lovelace"
contact.fullName; // "Ada King Lovelace"
\`\`\`

The starter includes \`rename(first, last, newNames)\`, which sets \`fullName\` to each text in turn and records \`[first, last, fullName]\` after each change, or the error. The tests call \`rename\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`rename("Ada", "Byron", ["Ada Lovelace"])\` | \`[["Ada", "Byron", "Ada Byron"], ["Ada", "Lovelace", "Ada Lovelace"]]\` |
| \`rename("Bo", "", ["  Cher "])\` | \`[["Bo", "", "Bo"], ["Cher", "", "Cher"]]\` |
| \`rename("Ana", "Ruiz", [" "])\` | \`[["Ana", "Ruiz", "Ana Ruiz"], "RangeError: A name cannot be empty"]\` |`,
  functionName: "rename",
  starter: `class Contact {
  constructor(first, last) {
    this.first = first;
    this.last = last;
  }

  get fullName() {
    // 1. When last is empty, return just first.
    return \`\${this.first} \${this.last}\`;
  }

  // 2. Add set fullName(text):
  //    - trim the text; if nothing is left, throw a RangeError;
  //    - find the first space: first is before it, last is the rest (trimmed at the start);
  //    - with no space, last is "".
}

${DRIVER}`,
  visibleTests: [
    {
      args: ["Ada", "Byron", ["Ada Lovelace"]],
      expected: [
        ["Ada", "Byron", "Ada Byron"],
        ["Ada", "Lovelace", "Ada Lovelace"],
      ],
    },
    {
      args: ["Bo", "", ["  Cher "]],
      expected: [
        ["Bo", "", "Bo"],
        ["Cher", "", "Cher"],
      ],
    },
    {
      args: ["Ana", "Ruiz", [" "]],
      expected: [["Ana", "Ruiz", "Ana Ruiz"], "RangeError: A name cannot be empty"],
    },
  ],
  hiddenTests: [
    {
      args: ["Ada", "Byron", ["Ada King Lovelace"]],
      expected: [
        ["Ada", "Byron", "Ada Byron"],
        ["Ada", "King Lovelace", "Ada King Lovelace"],
      ],
      label: "only the first space splits",
    },
    {
      args: ["Kim", "Lee", ["Kim    Park"]],
      expected: [
        ["Kim", "Lee", "Kim Lee"],
        ["Kim", "Park", "Kim Park"],
      ],
      label: "several spaces between the names",
    },
    {
      args: ["Ana", "Ruiz", ["", "Eva Ruiz"]],
      expected: [
        ["Ana", "Ruiz", "Ana Ruiz"],
        "RangeError: A name cannot be empty",
        ["Eva", "Ruiz", "Eva Ruiz"],
      ],
      label: "a refused name changes nothing, and later names still work",
    },
    {
      args: ["Sam", "Hill", ["Prince", "Jo March"]],
      expected: [
        ["Sam", "Hill", "Sam Hill"],
        ["Prince", "", "Prince"],
        ["Jo", "March", "Jo March"],
      ],
      label: "a one-word name clears the last name",
    },
    {
      args: ["Mo", "", []],
      expected: [["Mo", "", "Mo"]],
      label: "no changes at all",
    },
  ],
  solution: `class Contact {
  constructor(first, last) {
    this.first = first;
    this.last = last;
  }

  get fullName() {
    return this.last === "" ? this.first : \`\${this.first} \${this.last}\`;
  }

  set fullName(text) {
    const tidy = text.trim();
    if (tidy === "") {
      throw new RangeError("A name cannot be empty");
    }
    const space = tidy.indexOf(" ");
    if (space === -1) {
      this.first = tidy;
      this.last = "";
    } else {
      this.first = tidy.slice(0, space);
      this.last = tidy.slice(space + 1).trim();
    }
  }
}

${DRIVER}`,
  explanation: `A getter runs when code **reads** \`contact.fullName\`; a setter runs when code **assigns** to it. Neither stores anything itself: the only real data stays in \`first\` and \`last\`, so the full name can never get out of step with its parts.

Without a setter, \`contact.fullName = "..."\` fails: in strict code, which a module always is, assigning to a property that only has a getter throws a **TypeError**. That is what the starter does.

The setter's order matters:

1. Check **before** changing anything. If the setter set \`first\` and only then found a problem, a refused name would leave the contact half-changed.
2. \`indexOf(" ")\` finds the first space, or \`-1\` when there is none.
3. \`slice\` cuts around it. \`trim()\` on the rest removes the extra spaces between the names, so \`"Kim    Park"\` still gives \`"Park"\`.

A \`RangeError\` says "this value is the right type, but not an allowed one", which fits an empty name well.`,
  alternative: {
    code: `class Contact {
  constructor(first, last) {
    this.first = first;
    this.last = last;
  }

  get fullName() {
    return [this.first, this.last].filter((part) => part !== "").join(" ");
  }

  set fullName(text) {
    const words = text.split(" ").filter((word) => word !== "");
    if (words.length === 0) {
      throw new RangeError("A name cannot be empty");
    }
    const [first, ...rest] = words;
    this.first = first;
    this.last = rest.join(" ");
  }
}

${DRIVER}`,
    note: "Split into words and drop the empty ones; destructuring with a rest element takes the first word and keeps the others together. Joining the rest with single spaces also tidies runs of spaces inside the last name.",
  },
});
