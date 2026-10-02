import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "tip-and-total",
  track: "first-steps",
  title: "Tip and total",
  difficulty: "hard",
  access: "free",
  concepts: ["numbers", "arithmetic", "rounding", "template-literals"],
  statement: `Finish the function \`tipAndTotal(bill, percent)\` so it works out a tip as a percentage of a bill and returns one line of text with the tip and the new total, each rounded to two decimal places.

| Call | Returns |
| --- | --- |
| \`tipAndTotal(30, 15)\` | \`"Tip: 4.50, Total: 34.50"\` |
| \`tipAndTotal(20, 10)\` | \`"Tip: 2.00, Total: 22.00"\` |

The tip is \`bill\` multiplied by \`percent\`, divided by 100. The total is the bill plus the tip. Both amounts always show exactly two decimal places, even when they are whole numbers.`,
  functionName: "tipAndTotal",
  starter:
    'function tipAndTotal(bill, percent) {\n  // 1. Work out the tip and the total.\n  // 2. Round each to two decimal places.\n  // 3. Build the line of text.\n  return "";\n}\n',
  visibleTests: [
    { args: [30, 15], expected: "Tip: 4.50, Total: 34.50" },
    { args: [20, 10], expected: "Tip: 2.00, Total: 22.00" },
  ],
  hiddenTests: [
    { args: [12.4, 20], expected: "Tip: 2.48, Total: 14.88", label: "a bill with decimals" },
    { args: [55, 18], expected: "Tip: 9.90, Total: 64.90", label: "a zero at the end" },
    {
      args: [99.99, 18],
      expected: "Tip: 18.00, Total: 117.99",
      label: "rounding up to a whole number",
    },
    { args: [7.25, 20], expected: "Tip: 1.45, Total: 8.70", label: "a small bill" },
    { args: [0, 15], expected: "Tip: 0.00, Total: 0.00", label: "nothing to pay" },
  ],
  solution:
    "function tipAndTotal(bill, percent) {\n  const tip = (bill * percent) / 100;\n  const total = bill + tip;\n  return `Tip: ${tip.toFixed(2)}, Total: ${total.toFixed(2)}`;\n}\n",
  explanation: `Work with plain numbers first and turn them into text only at the end.

1. \`bill * percent / 100\` is the tip. For a bill of 30 at 15 percent that is \`4.5\`.
2. \`bill + tip\` is the total, \`34.5\`.
3. \`toFixed(2)\` rounds each number to two decimal places and returns it as text, adding zeros where needed: \`"4.50"\` and \`"34.50"\`.

If you rounded the tip with \`toFixed\` before adding it, \`bill + tip\` would join a number and a string, giving something like \`"304.50"\`. Keeping numbers as numbers until the last line avoids that.`,
  alternative: {
    code: 'function tipAndTotal(bill, percent) {\n  const tipHundredths = Math.round(bill * percent);\n  const totalHundredths = Math.round(bill * 100) + tipHundredths;\n  const tip = (tipHundredths / 100).toFixed(2);\n  const total = (totalHundredths / 100).toFixed(2);\n  return "Tip: " + tip + ", Total: " + total;\n}\n',
    note: "Counting in hundredths keeps every sum a whole number, so the tip and the total always agree to the last hundredth. bill * percent / 100 is a number of whole units, so bill * percent is already a number of hundredths.",
  },
});
