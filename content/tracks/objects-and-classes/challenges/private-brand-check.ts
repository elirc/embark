import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call checkTicket. Leave it as it is.
// kind says what to compare a real ticket with: "ticket" (another real ticket),
// "plain" (a plain object that looks like one), "fake" (an object made with
// Object.create(Ticket.prototype)), "null" or "number".
function checkTicket(code, kind, otherCode) {
  const ticket = new Ticket(code);
  const others = {
    ticket: () => new Ticket(otherCode),
    plain: () => ({ code: otherCode, use: () => true }),
    fake: () => Object.create(Ticket.prototype),
    null: () => null,
    number: () => 42,
  };
  const other = others[kind]();
  return {
    isTicket: Ticket.isTicket(other),
    looksLikeOne: other instanceof Ticket,
    same: ticket.sameAs(other),
    uses: [ticket.use(), ticket.use()],
    publicFields: Object.keys(ticket),
  };
}
`;

export default defineChallenge({
  id: "private-brand-check",
  track: "objects-and-classes",
  title: "Is it a real ticket?",
  difficulty: "medium",
  access: "pro",
  concepts: ["private-fields", "static-methods", "instanceof", "prototype", "classes"],
  statement: `A concert app scans tickets. A forged ticket must never pass, and \`instanceof\` is easy to fool: \`Object.create(Ticket.prototype)\` makes an object whose prototype is \`Ticket.prototype\`, so \`instanceof Ticket\` says \`true\`, yet no constructor ever ran for it.

A private field is a better test. Only objects made by the class's constructor have its private fields, and \`#code in value\` asks whether \`value\` has the private field \`#code\`. It only works on objects: on \`null\` or a number it throws a TypeError.

Finish the \`Ticket\` class:

- \`new Ticket(code)\` keeps \`code\` in the private field \`#code\`, and remembers in another private field whether the ticket was used. It has no public fields.
- \`static isTicket(value)\` returns \`true\` only for real tickets. It never throws.
- \`use()\` returns \`true\` the first time and \`false\` every time after.
- \`sameAs(other)\` returns \`true\` when \`other\` is a real ticket with the same code. A method of the class may read another ticket's private fields: \`other.#code\`. It never throws.

The starter includes \`checkTicket(code, kind, otherCode)\`, which compares a real ticket with something else and reports what your class says, along with what \`instanceof\` says. The tests call \`checkTicket\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`checkTicket("A1", "ticket", "A1")\` | \`{ isTicket: true, looksLikeOne: true, same: true, uses: [true, false], publicFields: [] }\` |
| \`checkTicket("A1", "fake", "A1")\` | \`{ isTicket: false, looksLikeOne: true, same: false, uses: [true, false], publicFields: [] }\` |`,
  functionName: "checkTicket",
  starter: `class Ticket {
  // 1. Declare the private fields #code and #used.
  constructor(code) {
    this.code = code; // 2. Store it privately instead.
  }

  // 3. static isTicket(value): only objects can be checked with #code in value,
  //    so check typeof value === "object" and value !== null first.
  static isTicket(value) {
    return value instanceof Ticket;
  }

  // 4. use(): true the first time only.
  // 5. sameAs(other): a real ticket (use isTicket) with the same #code.
}

${DRIVER}`,
  visibleTests: [
    {
      args: ["A1", "ticket", "A1"],
      expected: { isTicket: true, looksLikeOne: true, same: true, uses: [true, false], publicFields: [] },
    },
    {
      args: ["A1", "fake", "A1"],
      expected: { isTicket: false, looksLikeOne: true, same: false, uses: [true, false], publicFields: [] },
    },
  ],
  hiddenTests: [
    {
      args: ["A1", "ticket", "B2"],
      expected: { isTicket: true, looksLikeOne: true, same: false, uses: [true, false], publicFields: [] },
      label: "a real ticket with a different code",
    },
    {
      args: ["C3", "plain", "C3"],
      expected: { isTicket: false, looksLikeOne: false, same: false, uses: [true, false], publicFields: [] },
      label: "a plain object with the same code is not a ticket",
    },
    {
      args: ["D4", "null", "D4"],
      expected: { isTicket: false, looksLikeOne: false, same: false, uses: [true, false], publicFields: [] },
      label: "null never throws",
    },
    {
      args: ["E5", "number", "E5"],
      expected: { isTicket: false, looksLikeOne: false, same: false, uses: [true, false], publicFields: [] },
      label: "a number never throws",
    },
    {
      args: ["", "ticket", ""],
      expected: { isTicket: true, looksLikeOne: true, same: true, uses: [true, false], publicFields: [] },
      label: "an empty code is still a code",
    },
  ],
  solution: `class Ticket {
  #code;
  #used = false;

  constructor(code) {
    this.#code = code;
  }

  static isTicket(value) {
    return typeof value === "object" && value !== null && #code in value;
  }

  use() {
    if (this.#used) {
      return false;
    }
    this.#used = true;
    return true;
  }

  sameAs(other) {
    return Ticket.isTicket(other) && other.#code === this.#code;
  }
}

${DRIVER}`,
  explanation: `\`instanceof\` only walks the prototype chain: it asks "is \`Ticket.prototype\` somewhere above this object?". Anyone can set up that chain with \`Object.create\` or \`Object.setPrototypeOf\`, so it answers "does it look like a ticket?", not "was it made as a ticket?".

Private fields are added by the constructor and nowhere else, so having \`#code\` is proof that the constructor ran. \`#code in value\` checks exactly that, without reading anything and without throwing for an object that lacks the field. This kind of check is often called a **brand check**.

Two guards keep the methods from ever throwing:

- \`#code in value\` throws a TypeError when \`value\` is not an object, so \`isTicket\` checks \`typeof value === "object" && value !== null\` first. (\`typeof null\` is \`"object"\`, which is why the \`null\` test is there.)
- \`other.#code\` throws a TypeError for an object without the field, so \`sameAs\` calls \`isTicket\` first. \`&&\` stops at the first \`false\`, so the read never happens for a fake.

A method can read \`other.#code\` because privacy in JavaScript is per **class**, not per object: code inside the class body may read the private fields of any instance of that class.`,
  alternative: {
    code: `class Ticket {
  #code;
  #used = false;

  constructor(code) {
    this.#code = code;
  }

  static isTicket(value) {
    try {
      value.#code;
      return true;
    } catch (error) {
      return false;
    }
  }

  use() {
    const first = !this.#used;
    this.#used = true;
    return first;
  }

  sameAs(other) {
    if (!Ticket.isTicket(other)) {
      return false;
    }
    return other.#code === this.#code;
  }
}

${DRIVER}`,
    note: "The older way to brand-check: try to read the private field and treat the TypeError as a no. It works for null and numbers too, because reading a private field of either throws. #code in value says the same thing without using an error for control flow.",
  },
});
