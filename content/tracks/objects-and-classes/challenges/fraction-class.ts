import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call fractionMath. Leave it as it is.
// a and b are [numerator, denominator] pairs.
function fractionMath(a, b) {
  try {
    const x = new Fraction(a[0], a[1]);
    const y = new Fraction(b[0], b[1]);
    return {
      x: \`\${x}\`,
      y: \`\${y}\`,
      sum: \`\${x.plus(y)}\`,
      product: \`\${x.times(y)}\`,
      equal: x.equals(y),
      value: x.value,
    };
  } catch (error) {
    return { error: \`\${error.name}: \${error.message}\` };
  }
}
`;

export default defineChallenge({
  id: "fraction-class",
  track: "objects-and-classes",
  title: "Fractions that keep themselves tidy",
  difficulty: "medium",
  access: "pro",
  concepts: ["classes", "constructors", "getters", "immutability", "range-error"],
  statement: `\`0.1 + 0.2\` is not exactly \`0.3\` in JavaScript, but \`1/10 + 2/10\` is exactly \`3/10\`. A \`Fraction\` class keeps numbers exact by storing a whole-number **numerator** (top) and **denominator** (bottom).

Finish \`Fraction\`. Every fraction is stored in its **simplest form**, so equal fractions always look the same:

- \`new Fraction(numerator, denominator)\` divides both by their greatest common divisor, and keeps the sign on the numerator: \`new Fraction(6, -8)\` is stored as \`-3/4\`. Zero is stored as \`0/1\`.
- A denominator of \`0\` throws a \`RangeError\` with the message \`"Denominator cannot be 0"\`.
- \`plus(other)\` and \`times(other)\` return **new** fractions: \`a/b + c/d = (ad + cb) / bd\` and \`a/b × c/d = ac / bd\`.
- \`equals(other)\` is \`true\` when the two fractions are the same number.
- \`value\` is a getter: the fraction as an ordinary number.
- \`toString()\` returns \`"3/4"\`, or just \`"2"\` when the denominator is \`1\`.

The **greatest common divisor** of two whole numbers is the largest number that divides both. Euclid's method finds it: while \`b\` is not \`0\`, replace \`a, b\` with \`b, a % b\`; then \`a\` is the answer. Use it on positive numbers (\`Math.abs\`).

The starter includes \`fractionMath(a, b)\`, which makes two fractions from \`[numerator, denominator]\` pairs and uses every part of the class. The tests call \`fractionMath\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`fractionMath([1, 2], [1, 3])\` | \`{ x: "1/2", y: "1/3", sum: "5/6", product: "1/6", equal: false, value: 0.5 }\` |
| \`fractionMath([2, 4], [3, 6])\` | \`{ x: "1/2", y: "1/2", sum: "1", product: "1/4", equal: true, value: 0.5 }\` |
| \`fractionMath([1, 0], [1, 2])\` | \`{ error: "RangeError: Denominator cannot be 0" }\` |`,
  functionName: "fractionMath",
  starter: `class Fraction {
  constructor(numerator, denominator) {
    // 1. Throw a RangeError when the denominator is 0.
    // 2. Move a negative sign to the numerator.
    // 3. Divide both by their greatest common divisor (Euclid's method).
    this.numerator = numerator;
    this.denominator = denominator;
  }

  // 4. plus(other) and times(other) return new Fractions.
  // 5. equals(other): with simplest forms, compare both parts.
  // 6. get value: the ordinary number.

  toString() {
    return \`\${this.numerator}/\${this.denominator}\`;
  }
}

${DRIVER}`,
  visibleTests: [
    {
      args: [
        [1, 2],
        [1, 3],
      ],
      expected: { x: "1/2", y: "1/3", sum: "5/6", product: "1/6", equal: false, value: 0.5 },
    },
    {
      args: [
        [2, 4],
        [3, 6],
      ],
      expected: { x: "1/2", y: "1/2", sum: "1", product: "1/4", equal: true, value: 0.5 },
    },
    {
      args: [
        [1, 0],
        [1, 2],
      ],
      expected: { error: "RangeError: Denominator cannot be 0" },
    },
  ],
  hiddenTests: [
    {
      args: [
        [6, -8],
        [3, 4],
      ],
      expected: { x: "-3/4", y: "3/4", sum: "0", product: "-9/16", equal: false, value: -0.75 },
      label: "a negative denominator moves its sign up",
    },
    {
      args: [
        [-5, -10],
        [1, 2],
      ],
      expected: { x: "1/2", y: "1/2", sum: "1", product: "1/4", equal: true, value: 0.5 },
      label: "two minus signs cancel out",
    },
    {
      args: [
        [0, 7],
        [0, -3],
      ],
      expected: { x: "0", y: "0", sum: "0", product: "0", equal: true, value: 0 },
      label: "zero is 0/1, whatever it was written as",
    },
    {
      args: [
        [12, 4],
        [7, 1],
      ],
      expected: { x: "3", y: "7", sum: "10", product: "21", equal: false, value: 3 },
      label: "whole numbers",
    },
    {
      args: [
        [1, 10],
        [2, 10],
      ],
      expected: { x: "1/10", y: "1/5", sum: "3/10", product: "1/50", equal: false, value: 0.1 },
      label: "exact where decimals are not",
    },
    {
      args: [
        [3, 5],
        [2, 0],
      ],
      expected: { error: "RangeError: Denominator cannot be 0" },
      label: "the second fraction has a zero denominator",
    },
  ],
  solution: `function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const rest = x % y;
    x = y;
    y = rest;
  }
  return x;
}

class Fraction {
  constructor(numerator, denominator) {
    if (denominator === 0) {
      throw new RangeError("Denominator cannot be 0");
    }
    const sign = denominator < 0 ? -1 : 1;
    const divisor = gcd(numerator, denominator);
    this.numerator = (sign * numerator) / divisor;
    this.denominator = Math.abs(denominator) / divisor;
    if (this.numerator === 0) {
      this.numerator = 0; // turns -0 into 0
      this.denominator = 1;
    }
  }

  plus(other) {
    return new Fraction(
      this.numerator * other.denominator + other.numerator * this.denominator,
      this.denominator * other.denominator,
    );
  }

  times(other) {
    return new Fraction(this.numerator * other.numerator, this.denominator * other.denominator);
  }

  equals(other) {
    return this.numerator === other.numerator && this.denominator === other.denominator;
  }

  get value() {
    return this.numerator / this.denominator;
  }

  toString() {
    return this.denominator === 1 ? \`\${this.numerator}\` : \`\${this.numerator}/\${this.denominator}\`;
  }
}

${DRIVER}`,
  explanation: `The key decision is to tidy every fraction **in the constructor**. Then every \`Fraction\` that exists is already in simplest form with a positive denominator, and every other method can rely on that:

- \`equals\` only compares the two parts, because \`2/4\` and \`1/2\` are both stored as \`1/2\`;
- \`toString\` never shows \`6/-8\`;
- \`plus\` and \`times\` can use the plain textbook formulas and pass the result to \`new Fraction\`, which tidies it.

That rule, "an object is always valid after its constructor", is called a **class invariant**, and it is one of the best reasons to use a class at all.

In the constructor, a negative denominator flips both signs, so \`6/-8\` and \`-6/8\` end up the same. Euclid's method finds the greatest common divisor; \`gcd(0, 7)\` is \`7\`, so zero becomes \`0/1\` on its own. The \`-0\` line matters for \`0/-3\`: \`-1 * 0\` is \`-0\`, and \`\${-0}\` prints \`"0"\` but \`Object.is\` and some tests see it as different.

A classic mistake is to compare \`value\`s in \`equals\`: decimals bring back exactly the rounding problems the class exists to avoid.`,
  alternative: {
    code: `const gcd = (a, b) => (b === 0 ? Math.abs(a) : gcd(b, a % b));

class Fraction {
  #top;
  #bottom;

  constructor(numerator, denominator) {
    if (denominator === 0) {
      throw new RangeError("Denominator cannot be 0");
    }
    if (numerator === 0) {
      this.#top = 0;
      this.#bottom = 1;
      return;
    }
    const d = gcd(numerator, denominator) * Math.sign(denominator);
    this.#top = numerator / d;
    this.#bottom = denominator / d;
  }

  get numerator() {
    return this.#top;
  }

  get denominator() {
    return this.#bottom;
  }

  plus(other) {
    return new Fraction(this.#top * other.denominator + other.numerator * this.#bottom, this.#bottom * other.denominator);
  }

  times(other) {
    return new Fraction(this.#top * other.numerator, this.#bottom * other.denominator);
  }

  equals(other) {
    return this.#top * other.denominator === other.numerator * this.#bottom;
  }

  get value() {
    return this.#top / this.#bottom;
  }

  toString() {
    return this.#bottom === 1 ? String(this.#top) : \`\${this.#top}/\${this.#bottom}\`;
  }
}

${DRIVER}`,
    note: "A recursive gcd, and private fields with getters so nothing outside can break the simplest form. Multiplying the divisor by the sign of the denominator moves the minus sign in the same step, and equals cross-multiplies instead of comparing parts.",
  },
});
