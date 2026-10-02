import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call issueTickets. Leave it as it is.
function issueTickets(names, lookups) {
  Ticket.reset();
  const tickets = names.map((name) => new Ticket(name));
  return {
    labels: tickets.map((ticket) => ticket.label),
    issued: Ticket.count,
    found: lookups.map((number) => Ticket.find(number)),
  };
}
`;

export default defineChallenge({
  id: "ticket-numbers",
  track: "objects-and-classes",
  title: "Numbered tickets",
  difficulty: "medium",
  access: "pro",
  concepts: ["classes", "static-fields", "static-methods", "getters", "this"],
  statement: `A help desk hands out numbered tickets. The numbering belongs to the **class**, not to any one ticket, so it is kept in **static** members: properties and methods that live on \`Ticket\` itself and are reached as \`Ticket.count\`, never through a ticket.

Finish the \`Ticket\` class:

- \`Ticket.count\` (static) is how many tickets have been made. It starts at \`0\`.
- \`new Ticket(name)\` adds 1 to \`Ticket.count\` and gives the new ticket that number as its \`number\` property. It also stores \`name\`.
- \`label\` is a getter that returns \`"#<number> <name>"\`, for example \`"#2 Bo"\`.
- \`Ticket.find(number)\` (static) returns the label of the ticket with that number, or \`null\` if there is none.
- \`Ticket.reset()\` (static) sets the count back to \`0\` and forgets every ticket.

\`\`\`js
Ticket.reset();
const first = new Ticket("Ana");
const second = new Ticket("Bo");
console.log(second.label);    // #2 Bo
console.log(Ticket.count);    // 2
console.log(Ticket.find(1));  // #1 Ana
console.log(Ticket.find(9));  // null
\`\`\`

The starter includes \`issueTickets(names, lookups)\`. It resets the class, makes one ticket per name, and returns the labels, \`Ticket.count\`, and \`Ticket.find\` for each number in \`lookups\`. The tests call \`issueTickets\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`issueTickets(["Ana", "Bo"], [1, 9])\` | \`{ labels: ["#1 Ana", "#2 Bo"], issued: 2, found: ["#1 Ana", null] }\` |`,
  functionName: "issueTickets",
  starter: `class Ticket {
  static count = 0;
  static all = [];

  static reset() {
    Ticket.count = 0;
    Ticket.all = [];
  }

  static find(number) {
    // Return the label of the ticket with this number, or null.
    return null;
  }

  constructor(name) {
    this.name = name;
    this.count = this.count + 1;
    this.number = this.count;
  }

  get label() {
    return \`#\${this.number} \${this.name}\`;
  }
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        ["Ana", "Bo"],
        [1, 9],
      ],
      expected: { labels: ["#1 Ana", "#2 Bo"], issued: 2, found: ["#1 Ana", null] },
    },
    {
      args: [["Cy", "Di", "Eve"], [3]],
      expected: { labels: ["#1 Cy", "#2 Di", "#3 Eve"], issued: 3, found: ["#3 Eve"] },
    },
  ],
  hiddenTests: [
    { args: [[], [1]], expected: { labels: [], issued: 0, found: [null] }, label: "no tickets" },
    {
      args: [
        ["Ana", "Bo"],
        [2, 1],
      ],
      expected: { labels: ["#1 Ana", "#2 Bo"], issued: 2, found: ["#2 Bo", "#1 Ana"] },
      label: "reset starts the numbers again",
    },
    {
      args: [["Fay"], [0, 1, 2]],
      expected: { labels: ["#1 Fay"], issued: 1, found: [null, "#1 Fay", null] },
      label: "numbers start at 1, not 0",
    },
    {
      args: [
        ["Kim", "Kim"],
        [1, 2],
      ],
      expected: { labels: ["#1 Kim", "#2 Kim"], issued: 2, found: ["#1 Kim", "#2 Kim"] },
      label: "two people with the same name",
    },
  ],
  solution: `class Ticket {
  static count = 0;
  static all = [];

  static reset() {
    Ticket.count = 0;
    Ticket.all = [];
  }

  static find(number) {
    const ticket = Ticket.all.find((t) => t.number === number);
    return ticket === undefined ? null : ticket.label;
  }

  constructor(name) {
    this.name = name;
    Ticket.count = Ticket.count + 1;
    this.number = Ticket.count;
    Ticket.all.push(this);
  }

  get label() {
    return \`#\${this.number} \${this.name}\`;
  }
}
${DRIVER}`,
  explanation: `Inside the constructor, \`this\` is the **new ticket**, not the class. The starter's \`this.count\` read a property the ticket did not have (\`undefined\`), added 1 to get \`NaN\`, and stored that on the ticket, while \`Ticket.count\` stayed at \`0\`. Writing \`Ticket.count\` reaches the one shared counter on the class.

Each ticket copies the counter's current value into its own \`number\`, so later tickets do not change earlier ones.

\`Ticket.all\` is a static list of every ticket made, so \`find\` can search it. The constructor pushes \`this\`, the ticket being built. \`Array.prototype.find\` returns \`undefined\` when nothing matches, which \`Ticket.find\` turns into \`null\`.

Because static members belong to the class, they keep their values between calls. That is why the driver calls \`Ticket.reset()\` first: without it, the second test's tickets would start at \`#3\`.`,
  alternative: {
    code: `class Ticket {
  static count = 0;
  static #labels = new Map();

  static reset() {
    this.count = 0;
    this.#labels.clear();
  }

  static find(number) {
    return this.#labels.has(number) ? this.#labels.get(number) : null;
  }

  constructor(name) {
    this.name = name;
    this.number = ++Ticket.count;
    Ticket.#labels.set(this.number, this.label);
  }

  get label() {
    return \`#\${this.number} \${this.name}\`;
  }
}
${DRIVER}`,
    note: "Inside a static method, `this` is the class itself, so `this.count` there means `Ticket.count`. A private static Map from number to label makes `find` a direct lookup instead of a search, and keeps the list out of reach of code outside the class. `++Ticket.count` adds one and gives back the new value in one step.",
  },
});
