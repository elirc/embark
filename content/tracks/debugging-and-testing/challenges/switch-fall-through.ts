import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "switch-fall-through",
  track: "debugging-and-testing",
  title: "Everyone ships from the wrong zone",
  difficulty: "medium",
  access: "pro",
  concepts: ["debugging", "switch-statement", "fall-through", "lookup-object", "refactoring"],
  statement: `A shop prices delivery by **zone**. \`shippingCost(country, kg)\` should return \`{ zone, cents }\`:

| Countries | Zone | Base | Per started kg |
| --- | --- | --- | --- |
| \`FR\`, \`DE\`, \`ES\` | \`"EU"\` | 500 | 100 |
| \`GB\` | \`"UK"\` | 700 | 150 |
| \`US\`, \`CA\` | \`"NA"\` | 900 | 200 |
| anything else | \`"World"\` | 1500 | 300 |

\`cents\` is the base plus the per-kg price times the weight rounded **up** to a whole kg (\`Math.ceil\`). Country codes come from different forms, so they may be lowercase or have spaces around them: \`" fr"\` is France.

Customers in France are charged the UK price, and customers in the US the World price. Customers who typed \`"gb"\` are charged the World price too. Find all the bugs and fix them.

| Call | Returns |
| --- | --- |
| \`shippingCost("FR", 2)\` | \`{ zone: "EU", cents: 700 }\` |
| \`shippingCost("US", 1.2)\` | \`{ zone: "NA", cents: 1300 }\` |
| \`shippingCost("gb", 0)\` | \`{ zone: "UK", cents: 700 }\` |`,
  functionName: "shippingCost",
  starter: `function shippingCost(country, kg) {
  // 1. Tidy the country code before looking at it.
  // 2. In a switch, a case without break carries on into the next case.
  //    Grouping several case labels is fine; falling into another zone is not.
  let zone;
  switch (country) {
    case "FR":
    case "DE":
    case "ES":
      zone = "EU";
    case "GB":
      zone = "UK";
      break;
    case "US":
    case "CA":
      zone = "NA";
    default:
      zone = "World";
  }
  const rates = { EU: [500, 100], UK: [700, 150], NA: [900, 200], World: [1500, 300] };
  const [base, perKg] = rates[zone];
  return { zone, cents: base + perKg * Math.ceil(kg) };
}
`,
  visibleTests: [
    { args: ["FR", 2], expected: { zone: "EU", cents: 700 } },
    { args: ["US", 1.2], expected: { zone: "NA", cents: 1300 } },
    { args: ["gb", 0], expected: { zone: "UK", cents: 700 } },
  ],
  hiddenTests: [
    { args: ["ES", 0.1], expected: { zone: "EU", cents: 600 }, label: "the last of the grouped EU codes" },
    { args: ["CA", 3], expected: { zone: "NA", cents: 1500 }, label: "the second NA code" },
    { args: [" de ", 1], expected: { zone: "EU", cents: 600 }, label: "spaces and lowercase" },
    { args: ["JP", 2.5], expected: { zone: "World", cents: 2400 }, label: "a country in no list" },
    { args: ["", 1], expected: { zone: "World", cents: 1800 }, label: "an empty code" },
    { args: ["GB", 4], expected: { zone: "UK", cents: 1300 }, label: "whole kilograms are not rounded up" },
  ],
  solution: `function shippingCost(country, kg) {
  let zone;
  switch (country.trim().toUpperCase()) {
    case "FR":
    case "DE":
    case "ES":
      zone = "EU";
      break;
    case "GB":
      zone = "UK";
      break;
    case "US":
    case "CA":
      zone = "NA";
      break;
    default:
      zone = "World";
  }
  const rates = { EU: [500, 100], UK: [700, 150], NA: [900, 200], World: [1500, 300] };
  const [base, perKg] = rates[zone];
  return { zone, cents: base + perKg * Math.ceil(kg) };
}
`,
  explanation: `A \`switch\` jumps to the first matching \`case\` and then runs **every line after it** until it meets a \`break\` (or the end). That is called **fall-through**.

Grouping labels uses it on purpose: \`case "FR": case "DE": case "ES":\` share one body. The bugs are the two places where a body ends without \`break\`:

- France sets \`zone = "EU"\`, falls into the \`GB\` case, and leaves with \`"UK"\`.
- The US sets \`"NA"\`, falls into \`default\`, and leaves with \`"World"\`.

The third bug is unrelated to the switch: \`case\` compares with \`===\`, so \`"gb"\` matches nothing. Tidying the input once with \`trim().toUpperCase()\` fixes every case at the same time.

A good habit when reading a \`switch\`: check that every body ends with \`break\` or \`return\`, and when fall-through is intended, leave a comment saying so. Many linters report a missing \`break\` for exactly this reason.`,
  alternative: {
    code: `const ZONES = { FR: "EU", DE: "EU", ES: "EU", GB: "UK", US: "NA", CA: "NA" };
const RATES = { EU: [500, 100], UK: [700, 150], NA: [900, 200], World: [1500, 300] };

function shippingCost(country, kg) {
  const code = country.trim().toUpperCase();
  const zone = Object.hasOwn(ZONES, code) ? ZONES[code] : "World";
  const [base, perKg] = RATES[zone];
  return { zone, cents: base + perKg * Math.ceil(kg) };
}
`,
    note: "Replace the switch with a lookup object: each country maps to its zone in one line, so there is no break to forget. Object.hasOwn keeps codes such as \"CONSTRUCTOR\" from finding something on the prototype chain.",
  },
});
