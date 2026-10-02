import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "ticket-number",
  track: "first-steps",
  title: "Ticket number",
  difficulty: "medium",
  access: "free",
  concepts: ["strings", "string-methods", "numbers", "types"],
  statement: `A ticket machine prints numbers with a \`#\` in front and always at least five digits, adding zeros at the front of short numbers.

Finish the function \`ticketLabel(n)\` so it returns the label for ticket number \`n\`.

| Call | Returns |
| --- | --- |
| \`ticketLabel(42)\` | \`"#00042"\` |
| \`ticketLabel(7)\` | \`"#00007"\` |
| \`ticketLabel(12345)\` | \`"#12345"\` |

\`n\` is a whole number, 0 or more. The string method \`padStart(length, fill)\` adds \`fill\` to the front of a string until it is \`length\` characters long. Numbers do not have \`padStart\`, so you will need the number as a string first.`,
  functionName: "ticketLabel",
  starter:
    'function ticketLabel(n) {\n  // Turn n into a string, pad it to five digits, and add "#".\n  return "#" + n;\n}\n',
  visibleTests: [
    { args: [42], expected: "#00042" },
    { args: [7], expected: "#00007" },
    { args: [12345], expected: "#12345" },
  ],
  hiddenTests: [
    { args: [0], expected: "#00000", label: "ticket zero" },
    { args: [999], expected: "#00999", label: "three digits" },
    { args: [1000], expected: "#01000", label: "four digits" },
    { args: [123456], expected: "#123456", label: "more than five digits is never cut" },
  ],
  solution:
    'function ticketLabel(n) {\n  const digits = String(n).padStart(5, "0");\n  return "#" + digits;\n}\n',
  explanation: `\`String(n)\` turns the number into text, so \`42\` becomes \`"42"\`. Text has \`padStart\`: \`"42".padStart(5, "0")\` adds zeros to the front until the string is five characters long, giving \`"00042"\`. A string that is already long enough comes back unchanged, so six-digit tickets are never cut short.

Finally, \`"#" + digits\` puts the hash sign in front.`,
  alternative: {
    code: 'function ticketLabel(n) {\n  return `#${`${n}`.padStart(5, "0")}`;\n}\n',
    note: "Placing a number inside a template literal also turns it into text, so `${n}` works like String(n). It fits on one line, but nested backticks are harder to read.",
  },
});
