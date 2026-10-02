import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call measure. Leave it as it is.
function measure(width, height) {
  const rect = new Rectangle(width, height);
  const first = {
    area: rect.area,
    perimeter: rect.perimeter,
    square: rect.isSquare(),
  };
  rect.width = rect.width + 1;
  return { ...first, widerArea: rect.area };
}
`;

export default defineChallenge({
  id: "rectangle-measure",
  track: "objects-and-classes",
  title: "Rectangle with getters",
  difficulty: "easy",
  access: "pro",
  concepts: ["classes", "getters", "methods", "this"],
  statement: `Finish the \`Rectangle\` class. A rectangle is made with \`new Rectangle(width, height)\` and stores both numbers as properties. It already has an \`area\` **getter**: a method you read like a property, without brackets.

Add:

- a \`perimeter\` getter that returns the distance all the way round: two widths plus two heights;
- an \`isSquare()\` method that returns \`true\` when the width and height are equal, and \`false\` otherwise.

\`\`\`js
const rect = new Rectangle(3, 2);
console.log(rect.area);       // 6
console.log(rect.perimeter);  // 10
console.log(rect.isSquare()); // false

rect.width = 2;
console.log(rect.area);       // 4: a getter works it out again on every read
\`\`\`

The starter includes \`measure(width, height)\`. It makes a rectangle and reads \`area\`, \`perimeter\` and \`isSquare()\`. Then it adds 1 to the width and reads \`area\` again as \`widerArea\`. The tests call \`measure\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`measure(3, 2)\` | \`{ area: 6, perimeter: 10, square: false, widerArea: 8 }\` |
| \`measure(4, 4)\` | \`{ area: 16, perimeter: 16, square: true, widerArea: 20 }\` |`,
  functionName: "measure",
  starter: `class Rectangle {
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }

  get area() {
    return this.width * this.height;
  }

  // Add a perimeter getter here.

  isSquare() {
    // your code
  }
}
${DRIVER}`,
  visibleTests: [
    { args: [3, 2], expected: { area: 6, perimeter: 10, square: false, widerArea: 8 } },
    { args: [4, 4], expected: { area: 16, perimeter: 16, square: true, widerArea: 20 } },
  ],
  hiddenTests: [
    {
      args: [1, 1],
      expected: { area: 1, perimeter: 4, square: true, widerArea: 2 },
      label: "the smallest square",
    },
    {
      args: [2.5, 4],
      expected: { area: 10, perimeter: 13, square: false, widerArea: 14 },
      label: "a width with a decimal part",
    },
    {
      args: [0, 0],
      expected: { area: 0, perimeter: 0, square: true, widerArea: 0 },
      label: "a rectangle with no size",
    },
    {
      args: [5, 6],
      expected: { area: 30, perimeter: 22, square: false, widerArea: 36 },
      label: "taller than it is wide",
    },
  ],
  solution: `class Rectangle {
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }

  get area() {
    return this.width * this.height;
  }

  get perimeter() {
    return 2 * (this.width + this.height);
  }

  isSquare() {
    return this.width === this.height;
  }
}
${DRIVER}`,
  explanation: `A **getter** is written like a method with \`get\` in front, and read like a property: \`rect.perimeter\`, not \`rect.perimeter()\`. The class runs the getter every time the property is read, so the answer always matches the current width and height. That is why \`widerArea\` changes after the driver widens the rectangle: nothing stored the old area.

\`isSquare\` stays an ordinary method because it answers a question, and its body is one comparison. \`this.width === this.height\` is already \`true\` or \`false\`, so you can return it directly instead of writing an \`if\`.

Without a \`return\`, a method gives back \`undefined\`, which is what the starter's \`isSquare\` did.`,
  alternative: {
    code: `class Rectangle {
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }

  get area() {
    return this.width * this.height;
  }

  get perimeter() {
    return this.width + this.height + this.width + this.height;
  }

  get square() {
    return this.width === this.height;
  }

  isSquare() {
    return this.square;
  }
}
${DRIVER}`,
    note: "The square test can itself be a getter, `square`, with `isSquare()` reading it through `this`. Methods and getters can use each other freely. Pick a getter for things that feel like a property of the shape, and a method for actions or questions that might take arguments later.",
  },
});
