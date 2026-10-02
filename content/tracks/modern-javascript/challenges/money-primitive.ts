import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call useMoney. Leave it as it is.
function useMoney(cents, currency) {
  const price = new Money(cents, currency);
  return {
    text: \`\${price}\`,
    label: String(price),
    number: Number(price),
    doubled: price * 2,
    plusOne: price + 1,
    over10: price > 10,
  };
}
`;

export default defineChallenge({
  id: "money-primitive",
  track: "modern-javascript",
  title: "Money that converts itself",
  difficulty: "medium",
  access: "pro",
  concepts: ["symbols", "symbol-to-primitive", "type-conversion", "classes"],
  statement: `A \`Money\` object stores an amount in **cents** (whole numbers avoid rounding trouble) and a currency code. You want it to behave sensibly when JavaScript has to turn it into a plain value:

- as **text** (in a template literal or \`String(price)\`), it reads \`"12.50 EUR"\`: the amount with two decimals, a space, then the currency;
- as a **number** (in \`Number(price)\`, \`price * 2\`, \`price > 10\`), it is the amount in whole units: \`12.5\`;
- with \`+\`, which could mean adding or joining text, it is the **number** too, so \`price + 1\` is \`13.5\`.

An object controls this with a method named by the well-known symbol \`Symbol.toPrimitive\`. JavaScript calls it with a **hint**, the kind of value it wants: \`"string"\`, \`"number"\` or \`"default"\` (the hint \`+\` and \`==\` use).

The starter includes \`useMoney(cents, currency)\`, which makes a \`Money\` and converts it in six ways. The tests call \`useMoney\`. Leave it as it is.

\`\`\`js
useMoney(1250, "EUR");
// { text: "12.50 EUR", label: "12.50 EUR", number: 12.5,
//   doubled: 25, plusOne: 13.5, over10: true }
\`\`\``,
  functionName: "useMoney",
  starter: `class Money {
  constructor(cents, currency) {
    this.cents = cents;
    this.currency = currency;
  }

  toString() {
    return (this.cents / 100).toFixed(2) + " " + this.currency;
  }
}
${DRIVER}`,
  visibleTests: [
    {
      args: [1250, "EUR"],
      expected: {
        text: "12.50 EUR",
        label: "12.50 EUR",
        number: 12.5,
        doubled: 25,
        plusOne: 13.5,
        over10: true,
      },
    },
    {
      args: [999, "USD"],
      expected: {
        text: "9.99 USD",
        label: "9.99 USD",
        number: 9.99,
        doubled: 19.98,
        plusOne: 10.99,
        over10: false,
      },
    },
  ],
  hiddenTests: [
    {
      args: [0, "GBP"],
      expected: {
        text: "0.00 GBP",
        label: "0.00 GBP",
        number: 0,
        doubled: 0,
        plusOne: 1,
        over10: false,
      },
      label: "zero",
    },
    {
      args: [5, "EUR"],
      expected: {
        text: "0.05 EUR",
        label: "0.05 EUR",
        number: 0.05,
        doubled: 0.1,
        plusOne: 1.05,
        over10: false,
      },
      label: "a few cents",
    },
    {
      args: [-250, "USD"],
      expected: {
        text: "-2.50 USD",
        label: "-2.50 USD",
        number: -2.5,
        doubled: -5,
        plusOne: -1.5,
        over10: false,
      },
      label: "a refund",
    },
    {
      args: [1000, "CHF"],
      expected: {
        text: "10.00 CHF",
        label: "10.00 CHF",
        number: 10,
        doubled: 20,
        plusOne: 11,
        over10: false,
      },
      label: "exactly 10 is not over 10",
    },
  ],
  solution: `class Money {
  constructor(cents, currency) {
    this.cents = cents;
    this.currency = currency;
  }

  [Symbol.toPrimitive](hint) {
    const amount = this.cents / 100;
    if (hint === "string") {
      return \`\${amount.toFixed(2)} \${this.currency}\`;
    }
    return amount;
  }
}
${DRIVER}`,
  explanation: `When JavaScript needs a plain value from an object, it first looks for a \`[Symbol.toPrimitive]\` method and calls it with a hint:

| Code | Hint | Result here |
| --- | --- | --- |
| \`\${price}\`, \`String(price)\` | \`"string"\` | \`"12.50 EUR"\` |
| \`Number(price)\`, \`price * 2\`, \`price > 10\` | \`"number"\` | \`12.5\` |
| \`price + 1\`, \`price == 12.5\` | \`"default"\` | \`12.5\` |

The solution answers \`"string"\` with the label and **everything else** with the number, so \`"default"\` behaves like a number and \`price + 1\` adds instead of joining.

The starter only had \`toString()\`. With no \`Symbol.toPrimitive\` and no number-giving \`valueOf\`, every conversion falls back to that text: \`Number("12.50 EUR")\` is \`NaN\`, and \`price + 1\` joins text to give \`"12.50 EUR1"\`.

Because \`Symbol.toPrimitive\` is a symbol, it can never clash with an ordinary property name: no data you store on an object can switch this behaviour on by accident.`,
  alternative: {
    code: `class Money {
  constructor(cents, currency) {
    this.cents = cents;
    this.currency = currency;
  }

  valueOf() {
    return this.cents / 100;
  }

  toString() {
    return \`\${(this.cents / 100).toFixed(2)} \${this.currency}\`;
  }
}
${DRIVER}`,
    note: 'The older pair of methods gives the same results here: string conversions try toString first, and number and default conversions try valueOf first. Symbol.toPrimitive puts all three cases in one place and can tell "default" apart when you need it.',
  },
});
