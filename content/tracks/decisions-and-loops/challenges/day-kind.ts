import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "day-kind",
  track: "decisions-and-loops",
  title: "Weekday or weekend",
  difficulty: "easy",
  access: "pro",
  concepts: ["switch", "strict-equality"],
  statement: `Finish the function \`dayKind(day)\` so it sorts a day name into a group.

| \`day\` | Returns |
| --- | --- |
| \`"Saturday"\` or \`"Sunday"\` | \`"weekend"\` |
| \`"Monday"\` to \`"Friday"\` | \`"weekday"\` |
| anything else | \`"not a day"\` |

| Call | Returns |
| --- | --- |
| \`dayKind("Saturday")\` | \`"weekend"\` |
| \`dayKind("Tuesday")\` | \`"weekday"\` |
| \`dayKind("Funday")\` | \`"not a day"\` |

A day name must match exactly, with a capital first letter: \`"saturday"\` is not a day name. The starter already handles Saturday with a \`switch\`; add the other days.`,
  functionName: "dayKind",
  starter: `function dayKind(day) {
  switch (day) {
    case "Saturday":
      return "weekend";
    // Add the other days here.
    default:
      return "not a day";
  }
}
`,
  visibleTests: [
    { args: ["Saturday"], expected: "weekend" },
    { args: ["Tuesday"], expected: "weekday" },
    { args: ["Funday"], expected: "not a day" },
  ],
  hiddenTests: [
    { args: ["Sunday"], expected: "weekend", label: "the other weekend day" },
    { args: ["Monday"], expected: "weekday", label: "the first weekday" },
    { args: ["Friday"], expected: "weekday", label: "the last weekday" },
    { args: ["Wednesday"], expected: "weekday", label: "the middle of the week" },
    { args: ["saturday"], expected: "not a day", label: "a name without its capital letter" },
    { args: [""], expected: "not a day", label: "an empty string" },
  ],
  solution: `function dayKind(day) {
  switch (day) {
    case "Saturday":
    case "Sunday":
      return "weekend";
    case "Monday":
    case "Tuesday":
    case "Wednesday":
    case "Thursday":
    case "Friday":
      return "weekday";
    default:
      return "not a day";
  }
}
`,
  explanation: `A \`switch\` compares \`day\` with each \`case\` using strict equality (\`===\`), from top to bottom, and starts running at the first match.

Cases can share one block. When \`day\` is \`"Sunday"\`, the \`case "Sunday":\` label matches, and the code runs on into the next statement it finds, which is \`return "weekend"\`. Stacking labels with nothing between them is how a \`switch\` says "any of these".

Because the comparison is \`===\`, \`"saturday"\` does not match \`"Saturday"\`, so it falls through to \`default\`. Each group ends in \`return\`, which leaves the function, so no \`break\` is needed.`,
  alternative: {
    code: `function dayKind(day) {
  if (day === "Saturday" || day === "Sunday") {
    return "weekend";
  }
  if (
    day === "Monday" ||
    day === "Tuesday" ||
    day === "Wednesday" ||
    day === "Thursday" ||
    day === "Friday"
  ) {
    return "weekday";
  }
  return "not a day";
}
`,
    note: "The same groups written with if and || (or). Each condition is true when any one of its comparisons is true. It works, but the switch lists the names with less repetition.",
  },
});
