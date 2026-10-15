import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call vectorReport. Leave it as it is.
function vectorReport(a, b, k) {
  const u = new Vector(a[0], a[1]);
  const v = new Vector(b[0], b[1]);
  return {
    sum: \`\${u.plus(v)}\`,
    scaled: \`\${u.times(k)}\`,
    chained: \`\${u.plus(v).times(k)}\`,
    length: u.length,
    u: \`\${u}\`,
    v: \`\${v}\`,
  };
}
`;

export default defineChallenge({
  id: "vector-math",
  track: "objects-and-classes",
  title: "Vectors that do not change",
  difficulty: "easy",
  access: "pro",
  concepts: ["classes", "methods", "getters", "immutability", "method-chaining"],
  statement: `A game moves things around with **vectors**: pairs of numbers \`x\` and \`y\`. Finish the \`Vector\` class:

- \`new Vector(x, y)\` stores \`x\` and \`y\`.
- \`plus(other)\` returns a **new** vector: \`(x + other.x, y + other.y)\`.
- \`times(k)\` returns a **new** vector: \`(x * k, y * k)\`.
- \`length\` is a getter: the distance from \`(0, 0)\`, \`Math.sqrt(x * x + y * y)\`.
- \`toString()\` returns \`"(x, y)"\`, such as \`"(3, -4)"\`. A template literal calls it for you.

\`plus\` and \`times\` must never change the vector they are called on or the one passed in. Because they return vectors, calls can be chained: \`u.plus(v).times(2)\`.

The starter includes \`vectorReport(a, b, k)\`, which makes \`u\` and \`v\` from two \`[x, y]\` pairs, uses every method, then shows \`u\` and \`v\` again to check they did not change. The tests call \`vectorReport\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`vectorReport([3, 4], [1, 2], 2)\` | \`{ sum: "(4, 6)", scaled: "(6, 8)", chained: "(8, 12)", length: 5, u: "(3, 4)", v: "(1, 2)" }\` |`,
  functionName: "vectorReport",
  starter: `class Vector {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  // 1. This changes the vector it is called on. Return a new Vector instead.
  plus(other) {
    this.x += other.x;
    this.y += other.y;
    return this;
  }

  // 2. Add times(k), which returns a new Vector.
  // 3. Add a length getter.
  // 4. Add toString(), which returns "(x, y)".
}

${DRIVER}`,
  visibleTests: [
    {
      args: [[3, 4], [1, 2], 2],
      expected: {
        sum: "(4, 6)",
        scaled: "(6, 8)",
        chained: "(8, 12)",
        length: 5,
        u: "(3, 4)",
        v: "(1, 2)",
      },
    },
    {
      args: [[1, 0], [0, 1], 3],
      expected: {
        sum: "(1, 1)",
        scaled: "(3, 0)",
        chained: "(3, 3)",
        length: 1,
        u: "(1, 0)",
        v: "(0, 1)",
      },
    },
  ],
  hiddenTests: [
    {
      args: [[0, 0], [0, 0], 5],
      expected: {
        sum: "(0, 0)",
        scaled: "(0, 0)",
        chained: "(0, 0)",
        length: 0,
        u: "(0, 0)",
        v: "(0, 0)",
      },
      label: "the zero vector",
    },
    {
      args: [[-6, 8], [6, -8], -1],
      expected: {
        sum: "(0, 0)",
        scaled: "(6, -8)",
        chained: "(0, 0)",
        length: 10,
        u: "(-6, 8)",
        v: "(6, -8)",
      },
      label: "negative numbers",
    },
    {
      args: [[2, 3], [5, 7], 0],
      expected: {
        sum: "(7, 10)",
        scaled: "(0, 0)",
        chained: "(0, 0)",
        length: Math.sqrt(13),
        u: "(2, 3)",
        v: "(5, 7)",
      },
      label: "times 0, and a length that is not whole",
    },
    {
      args: [[1.5, 2], [0.5, 0], 2],
      expected: {
        sum: "(2, 2)",
        scaled: "(3, 4)",
        chained: "(4, 4)",
        length: 2.5,
        u: "(1.5, 2)",
        v: "(0.5, 0)",
      },
      label: "decimal parts",
    },
    {
      args: [[5, 12], [-5, -12], 0.5],
      expected: {
        sum: "(0, 0)",
        scaled: "(2.5, 6)",
        chained: "(0, 0)",
        length: 13,
        u: "(5, 12)",
        v: "(-5, -12)",
      },
      label: "a vector and its opposite",
    },
  ],
  solution: `class Vector {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  plus(other) {
    return new Vector(this.x + other.x, this.y + other.y);
  }

  times(k) {
    return new Vector(this.x * k, this.y * k);
  }

  get length() {
    return Math.sqrt(this.x * this.x + this.y * this.y);
  }

  toString() {
    return \`(\${this.x}, \${this.y})\`;
  }
}

${DRIVER}`,
  explanation: `The starter's \`plus\` **mutates**: it changes \`this\` and returns it. The sum looks right, but \`u\` itself has moved, so every later use of \`u\` is wrong. In a game, that is the bug where adding a speed to a position also changes the speed.

Returning \`new Vector(...)\` keeps both inputs as they were. Each method builds its answer from \`this\` and its argument and leaves them alone, so the order in which you call things never matters.

Chaining still works, because each call returns a \`Vector\`, and the next method is called on that new vector: \`u.plus(v).times(k)\` reads left to right.

\`length\` is a getter, so you read it like a property (\`u.length\`) and it is worked out on every read. \`toString\` is the method JavaScript calls whenever an object has to become text, as in a template literal.`,
  alternative: {
    code: `class Vector {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    Object.freeze(this);
  }

  plus(other) {
    return new Vector(this.x + other.x, this.y + other.y);
  }

  times(k) {
    return new Vector(this.x * k, this.y * k);
  }

  get length() {
    return Math.hypot(this.x, this.y);
  }

  toString() {
    return \`(\${this.x}, \${this.y})\`;
  }
}

${DRIVER}`,
    note: "Freezing each vector in its constructor turns any accidental change into an error instead of a silent bug. Math.hypot(x, y) works out the same length as the square root of x squared plus y squared.",
  },
});
