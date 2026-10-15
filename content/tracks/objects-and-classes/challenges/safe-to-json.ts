import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call exportMembers. Leave it as it is.
// people: [name, email, pin] for each member.
function exportMembers(people) {
  const members = people.map(([name, email, pin]) => new Member(name, email, pin));
  return {
    json: JSON.stringify(members),
    pins: members.map((member, i) => [member.checkPin(people[i][2]), member.checkPin("0000")]),
    emails: members.map((member) => member.email),
  };
}
`;

export default defineChallenge({
  id: "safe-to-json",
  track: "objects-and-classes",
  title: "Choose what JSON shows",
  difficulty: "easy",
  access: "pro",
  concepts: ["classes", "private-fields", "getters", "json", "methods"],
  statement: `A club's app saves its members as JSON for a public members list. The list must show each member's \`name\` and \`initials\`, and nothing else: no email address, and certainly no PIN.

Finish the \`Member\` class:

- \`new Member(name, email, pin)\` keeps \`name\` and \`email\` as public properties. The app still uses \`email\` inside the code.
- The PIN must not be reachable from outside: keep it in a **private field**, \`#pin\`. \`checkPin(attempt)\` returns \`true\` when \`attempt\` matches it.
- \`initials\` is a getter: the first letter of each word of the name, in capitals. \`"ada lovelace"\` gives \`"AL"\`. A name may have extra spaces at its ends or between its words; they do not make words.
- \`toJSON()\` decides what JSON shows. When \`JSON.stringify\` meets an object with a \`toJSON\` method, it calls it and writes whatever it returns instead. Return \`{ name, initials }\`.

JSON only shows an object's own public fields: getters, which live on the class, and private fields are left out unless \`toJSON\` adds them.

The starter includes \`exportMembers(people)\`, which turns \`[name, email, pin]\` lists into members and returns the JSON text, the result of \`checkPin\` with the right PIN and with \`"0000"\`, and each member's \`email\`. The tests call \`exportMembers\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`exportMembers([["Ada Lovelace", "ada@club.org", "1815"]])\` | \`{ json: '[{"name":"Ada Lovelace","initials":"AL"}]', pins: [[true, false]], emails: ["ada@club.org"] }\` |`,
  functionName: "exportMembers",
  starter: `class Member {
  constructor(name, email, pin) {
    this.name = name;
    this.email = email;
    this.pin = pin; // 1. Anyone can read this. Make it a private field.
  }

  // 2. checkPin(attempt): compare attempt with the private PIN.
  // 3. A getter, initials: the first letter of each word, in capitals.
  // 4. toJSON(): return just { name, initials }.
}

${DRIVER}`,
  visibleTests: [
    {
      args: [[["Ada Lovelace", "ada@club.org", "1815"]]],
      expected: {
        json: '[{"name":"Ada Lovelace","initials":"AL"}]',
        pins: [[true, false]],
        emails: ["ada@club.org"],
      },
    },
    {
      args: [
        [
          ["grace hopper", "grace@club.org", "1906"],
          ["Alan", "alan@club.org", "4242"],
        ],
      ],
      expected: {
        json: '[{"name":"grace hopper","initials":"GH"},{"name":"Alan","initials":"A"}]',
        pins: [
          [true, false],
          [true, false],
        ],
        emails: ["grace@club.org", "alan@club.org"],
      },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: { json: "[]", pins: [], emails: [] }, label: "no members at all" },
    {
      args: [[["Mary Jane Smith", "mj@club.org", "0000"]]],
      expected: {
        json: '[{"name":"Mary Jane Smith","initials":"MJS"}]',
        pins: [[true, true]],
        emails: ["mj@club.org"],
      },
      label: "three words, and a PIN that really is 0000",
    },
    {
      args: [[["  Tim   Berners-Lee ", "tim@club.org", "1989"]]],
      expected: {
        json: '[{"name":"  Tim   Berners-Lee ","initials":"TB"}]',
        pins: [[true, false]],
        emails: ["tim@club.org"],
      },
      label: "extra spaces in the name",
    },
    {
      args: [[["Ola", "ola@club.org", "12"]]],
      expected: {
        json: '[{"name":"Ola","initials":"O"}]',
        pins: [[true, false]],
        emails: ["ola@club.org"],
      },
      label: "a one-word name",
    },
    {
      args: [
        [
          ["bo li", "bo@club.org", "1"],
          ["Cy", "cy@club.org", "2"],
        ],
      ],
      expected: {
        json: '[{"name":"bo li","initials":"BL"},{"name":"Cy","initials":"C"}]',
        pins: [
          [true, false],
          [true, false],
        ],
        emails: ["bo@club.org", "cy@club.org"],
      },
      label: "lowercase names still give capital initials",
    },
  ],
  solution: `class Member {
  #pin;

  constructor(name, email, pin) {
    this.name = name;
    this.email = email;
    this.#pin = pin;
  }

  checkPin(attempt) {
    return attempt === this.#pin;
  }

  get initials() {
    return this.name
      .split(" ")
      .filter((word) => word !== "")
      .map((word) => word[0].toUpperCase())
      .join("");
  }

  toJSON() {
    return { name: this.name, initials: this.initials };
  }
}

${DRIVER}`,
  explanation: `Two different tools keep the data safe, and they protect against different things.

- The **private field** \`#pin\` protects the PIN from other **code**. Only methods written inside the class body can read \`this.#pin\`; \`member.pin\` is \`undefined\` and \`member.#pin\` outside the class is a syntax error. \`checkPin\` lets the app use the PIN without ever handing it out.
- **\`toJSON\`** protects the data from the **output**. \`email\` must stay a public property, because the app reads it, so privacy alone cannot hide it from JSON. \`toJSON\` lists exactly what goes out. Listing what to keep, rather than deleting what to hide, is the safer habit: a field added to the class next year stays out of the export until someone decides otherwise.

\`toJSON\` also has to **add** something: \`initials\` is a getter, which lives on the class's prototype, not on the object, and \`JSON.stringify\` only writes an object's own properties.

In \`initials\`, \`filter((word) => word !== "")\` drops the empty pieces that \`split(" ")\` makes when a name has extra spaces.`,
  alternative: {
    code: `class Member {
  #pin;

  constructor(name, email, pin) {
    this.name = name;
    this.email = email;
    this.#pin = pin;
  }

  checkPin(attempt) {
    return attempt === this.#pin;
  }

  get initials() {
    let result = "";
    let atWordStart = true;
    for (const ch of this.name) {
      if (ch === " ") {
        atWordStart = true;
      } else if (atWordStart) {
        result += ch.toUpperCase();
        atWordStart = false;
      }
    }
    return result;
  }

  toJSON() {
    const { name, initials } = this;
    return { name, initials };
  }
}

${DRIVER}`,
    note: "The initials come from one pass over the letters: a letter right after a space (or at the very start) begins a word. Destructuring this in toJSON reads the property and the getter in one line.",
  },
});
