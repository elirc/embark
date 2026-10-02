import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "pure-spend",
  track: "functions",
  title: "Spend without side effects",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "pure-functions", "side-effects", "conditionals"],
  statement: `The starter's \`afterSpending\` works on a variable \`wallet\` that lives **outside** the function. Every call changes \`wallet\`, so calling it twice with the same arguments gives two different answers.

Rewrite \`afterSpending(balance, amount)\` as a **pure function**: it works only from its parameters, changes nothing outside itself, and returns the balance left after spending \`amount\`. If \`amount\` is more than \`balance\`, the purchase is refused and the balance comes back unchanged.

| Call | Returns |
| --- | --- |
| \`afterSpending(50, 20)\` | \`30\` |
| \`afterSpending(50, 20)\` again | \`30\` |
| \`afterSpending(10, 25)\` | \`10\` (not enough money) |

The tests call your function several times in a row, so any value it keeps between calls will show up.`,
  functionName: "afterSpending",
  starter: `let wallet = 50;

function afterSpending(balance, amount) {
  // This version changes wallet, which lives outside the function.
  // Rewrite it so it uses only balance and amount.
  wallet = wallet - amount;
  return wallet;
}
`,
  visibleTests: [
    { args: [50, 20], expected: 30 },
    { args: [50, 20], expected: 30, label: "the same arguments give the same answer" },
    { args: [10, 25], expected: 10 },
  ],
  hiddenTests: [
    { args: [100, 0], expected: 100, label: "spending nothing" },
    { args: [40, 40], expected: 0, label: "spending everything" },
    { args: [7.5, 2.5], expected: 5, label: "decimal amounts" },
    { args: [0, 1], expected: 0, label: "an empty balance" },
    { args: [50, 20], expected: 30, label: "the first call again, after the others" },
  ],
  solution: `function afterSpending(balance, amount) {
  if (amount > balance) {
    return balance;
  }
  return balance - amount;
}
`,
  explanation: `A **pure function** gives the same result for the same arguments and has no side effects: it does not change variables outside itself, print, or draw. The starter broke both rules. It changed \`wallet\`, and because \`wallet\` remembered every earlier call, the second \`afterSpending(50, 20)\` returned \`10\` instead of \`30\`.

The pure version reads only \`balance\` and \`amount\`. The \`if\` handles the refused purchase first; otherwise the new balance is simply \`balance - amount\`. Nothing is stored, so the order of the calls no longer matters.

The caller decides what to do with the result, for example \`wallet = afterSpending(wallet, 20);\`. The change still happens, but in one visible place instead of hidden inside the function.`,
  alternative: {
    code: `const afterSpending = (balance, amount) => (amount > balance ? balance : balance - amount);
`,
    note: "The same rule as one arrow function with the conditional operator. Short pure functions like this one are easy to read in a single line.",
  },
});
