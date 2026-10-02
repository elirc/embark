import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call runAccount. Leave it as it is.
function runAccount(opening, overdraft, actions) {
  const account = new BankAccount(opening, overdraft);
  const answers = actions.map(([kind, amount]) => account[kind](amount));
  account.history.push("sneaky extra line");
  return {
    answers,
    balance: account.balance,
    history: account.history,
    publicFields: Object.keys(account),
  };
}
`;

export default defineChallenge({
  id: "bank-account",
  track: "objects-and-classes",
  title: "A bank account that guards its balance",
  difficulty: "medium",
  access: "pro",
  concepts: ["classes", "private-fields", "getters", "encapsulation", "copying"],
  statement: `Rewrite the \`BankAccount\` class so its money is safe. \`new BankAccount(opening, overdraft)\` opens an account with \`opening\` in it. \`overdraft\` is how far below zero the balance may go.

- \`deposit(amount)\` adds the amount and returns \`true\`.
- \`withdraw(amount)\` takes the amount out and returns \`true\`, but only if the balance afterwards is no lower than \`-overdraft\`.
- Any amount that is \`0\` or less is refused. A refused action changes nothing and returns \`false\`.
- \`balance\` is a getter for the current balance.
- \`history\` is a getter for the list of everything that happened, as text: \`"open 100"\` first, then \`"deposit 50"\`, \`"withdraw 30"\`, or \`"refused withdraw 500"\` for each action.

Code outside the class must not be able to change the account except through \`deposit\` and \`withdraw\`. Keep the balance and the list in **private fields** (\`#balance\`), and make \`history\` hand out a **copy** of the list, so changing what it returns does not change the record.

\`\`\`js
const account = new BankAccount(20, 50);
account.withdraw(60);   // true: the balance is now -40, within the overdraft
account.withdraw(20);   // false: -60 would be past -50
console.log(account.balance); // -40
console.log(account.history); // ["open 20", "withdraw 60", "refused withdraw 20"]
\`\`\`

The starter includes \`runAccount(opening, overdraft, actions)\`. It opens an account, runs each \`[kind, amount]\` action and collects the answers. Then it tries to push a line onto \`account.history\`, and returns the answers, the balance, the history, and \`Object.keys(account)\` (the account's public fields, which should be none). The tests call \`runAccount\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`runAccount(100, 0, [["deposit", 50], ["withdraw", 30]])\` | \`{ answers: [true, true], balance: 120, history: ["open 100", "deposit 50", "withdraw 30"], publicFields: [] }\` |`,
  functionName: "runAccount",
  starter: `class BankAccount {
  constructor(opening, overdraft) {
    this.balance = opening;
    this.overdraft = overdraft;
    this.history = [\`open \${opening}\`];
  }

  deposit(amount) {
    this.balance = this.balance + amount;
    this.history.push(\`deposit \${amount}\`);
    return true;
  }

  withdraw(amount) {
    this.balance = this.balance - amount;
    this.history.push(\`withdraw \${amount}\`);
    return true;
  }
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        100,
        0,
        [
          ["deposit", 50],
          ["withdraw", 30],
        ],
      ],
      expected: {
        answers: [true, true],
        balance: 120,
        history: ["open 100", "deposit 50", "withdraw 30"],
        publicFields: [],
      },
    },
    {
      args: [
        20,
        50,
        [
          ["withdraw", 60],
          ["withdraw", 20],
        ],
      ],
      expected: {
        answers: [true, false],
        balance: -40,
        history: ["open 20", "withdraw 60", "refused withdraw 20"],
        publicFields: [],
      },
    },
  ],
  hiddenTests: [
    {
      args: [0, 25, [["withdraw", 25]]],
      expected: {
        answers: [true],
        balance: -25,
        history: ["open 0", "withdraw 25"],
        publicFields: [],
      },
      label: "exactly at the overdraft limit",
    },
    {
      args: [10, 0, [["withdraw", 11]]],
      expected: {
        answers: [false],
        balance: 10,
        history: ["open 10", "refused withdraw 11"],
        publicFields: [],
      },
      label: "no overdraft allowed",
    },
    {
      args: [
        5,
        100,
        [
          ["deposit", -5],
          ["withdraw", 0],
          ["deposit", 0],
        ],
      ],
      expected: {
        answers: [false, false, false],
        balance: 5,
        history: ["open 5", "refused deposit -5", "refused withdraw 0", "refused deposit 0"],
        publicFields: [],
      },
      label: "zero and negative amounts",
    },
    {
      args: [50, 0, []],
      expected: { answers: [], balance: 50, history: ["open 50"], publicFields: [] },
      label: "an account with no actions",
    },
    {
      args: [
        0,
        10,
        [
          ["withdraw", 10],
          ["withdraw", 1],
          ["deposit", 30],
          ["withdraw", 25],
        ],
      ],
      expected: {
        answers: [true, false, true, true],
        balance: -5,
        history: ["open 0", "withdraw 10", "refused withdraw 1", "deposit 30", "withdraw 25"],
        publicFields: [],
      },
      label: "back into the overdraft after a deposit",
    },
  ],
  solution: `class BankAccount {
  #balance;
  #overdraft;
  #history;

  constructor(opening, overdraft) {
    this.#balance = opening;
    this.#overdraft = overdraft;
    this.#history = [\`open \${opening}\`];
  }

  get balance() {
    return this.#balance;
  }

  get history() {
    return [...this.#history];
  }

  deposit(amount) {
    if (amount <= 0) {
      this.#history.push(\`refused deposit \${amount}\`);
      return false;
    }
    this.#balance = this.#balance + amount;
    this.#history.push(\`deposit \${amount}\`);
    return true;
  }

  withdraw(amount) {
    if (amount <= 0 || this.#balance - amount < -this.#overdraft) {
      this.#history.push(\`refused withdraw \${amount}\`);
      return false;
    }
    this.#balance = this.#balance - amount;
    this.#history.push(\`withdraw \${amount}\`);
    return true;
  }
}
${DRIVER}`,
  explanation: `**Private fields.** A name that starts with \`#\` is a private field. It must be declared at the top of the class body, and only code inside the class can read or write it: \`account.#balance\` outside the class is a SyntaxError. Private fields also never show up in \`Object.keys\`, which is why \`publicFields\` comes out empty. The starter's public \`balance\` could be set to anything by any code.

**Getters as read-only windows.** \`get balance()\` lets outside code read the balance. With no matching setter, it cannot be assigned.

**Hand out copies.** Returning \`this.#history\` itself would hand outside code a **reference** to the private array, and \`push\` on it would change the record: the field would be private, but its contents would not. \`[...this.#history]\` returns a new array each time, so the driver's sneaky line only lands in a throwaway copy.

**The overdraft rule** checks the balance the withdrawal **would** leave, \`this.#balance - amount\`, against \`-this.#overdraft\`. Refusing before changing anything is what keeps refused actions harmless.`,
  alternative: {
    code: `class BankAccount {
  #balance;
  #overdraft;
  #history = [];

  constructor(opening, overdraft) {
    this.#balance = opening;
    this.#overdraft = overdraft;
    this.#history.push(\`open \${opening}\`);
  }

  get balance() {
    return this.#balance;
  }

  get history() {
    return this.#history.slice();
  }

  #apply(kind, amount, change) {
    const after = this.#balance + change;
    const allowed = amount > 0 && after >= -this.#overdraft;
    if (allowed) {
      this.#balance = after;
    }
    this.#history.push(\`\${allowed ? "" : "refused "}\${kind} \${amount}\`);
    return allowed;
  }

  deposit(amount) {
    return this.#apply("deposit", amount, amount);
  }

  withdraw(amount) {
    return this.#apply("withdraw", amount, -amount);
  }
}
${DRIVER}`,
    note: "One private method, `#apply`, does the checking, updating and recording for both actions, so the rules cannot drift apart. A deposit can never break the overdraft rule, so applying the same check to both is safe. `slice()` with no arguments copies the whole array, just like spread.",
  },
});
