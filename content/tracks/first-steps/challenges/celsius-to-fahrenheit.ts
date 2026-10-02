import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "celsius-to-fahrenheit",
  track: "first-steps",
  title: "Celsius to Fahrenheit",
  difficulty: "easy",
  access: "free",
  concepts: ["numbers", "arithmetic", "operator-precedence"],
  statement: `Temperatures are measured on two common scales. To turn degrees Celsius into degrees Fahrenheit, multiply by 9, divide by 5, then add 32.

Finish the function \`toFahrenheit(celsius)\` so it returns the temperature in Fahrenheit.

| Call | Returns |
| --- | --- |
| \`toFahrenheit(0)\` | \`32\` |
| \`toFahrenheit(100)\` | \`212\` |
| \`toFahrenheit(20)\` | \`68\` |

Return a number. Do not round it.`,
  functionName: "toFahrenheit",
  starter:
    "function toFahrenheit(celsius) {\n  // Multiply by 9, divide by 5, then add 32.\n  return celsius;\n}\n",
  visibleTests: [
    { args: [0], expected: 32 },
    { args: [100], expected: 212 },
    { args: [20], expected: 68 },
  ],
  hiddenTests: [
    { args: [-40], expected: -40, label: "where the two scales meet" },
    { args: [-10], expected: 14, label: "below freezing" },
    { args: [37], expected: 98.6, label: "a decimal answer" },
    { args: [21.5], expected: 70.7, label: "a decimal temperature" },
  ],
  solution: "function toFahrenheit(celsius) {\n  return (celsius * 9) / 5 + 32;\n}\n",
  explanation: `JavaScript follows the usual order of operations: \`*\` and \`/\` happen before \`+\`, working from left to right. So \`celsius * 9 / 5 + 32\` multiplies, then divides, and adds 32 last, which is exactly the recipe in the statement. The round brackets around \`celsius * 9\` are not needed, but they make the order easy to see.

A common mistake is \`celsius + 32 * 9 / 5\`, which multiplies 32 first because \`*\` comes before \`+\`.`,
  alternative: {
    code: "function toFahrenheit(celsius) {\n  return celsius * 1.8 + 32;\n}\n",
    note: "Multiplying by 9 and dividing by 5 is the same as multiplying by 1.8, so the formula can be one step shorter.",
  },
});
