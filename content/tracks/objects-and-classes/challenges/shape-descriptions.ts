import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call describeAll. Leave it as it is.
function describeAll(specs) {
  const shapes = specs.map(([kind, size]) => {
    if (kind === "circle") {
      return new Circle(size);
    }
    if (kind === "square") {
      return new Square(size);
    }
    return new Shape(kind);
  });
  return shapes.map((shape) => (shape instanceof Shape ? shape.describe() : "not a Shape"));
}
`;

const SHAPE_AND_CIRCLE = `class Shape {
  constructor(name) {
    this.name = name;
  }

  area() {
    return 0;
  }

  describe() {
    return \`\${this.name} with area \${this.area().toFixed(2)}\`;
  }
}

class Circle extends Shape {
  constructor(radius) {
    super("circle");
    this.radius = radius;
  }

  area() {
    return Math.PI * this.radius ** 2;
  }
}
`;

export default defineChallenge({
  id: "shape-descriptions",
  track: "objects-and-classes",
  title: "Shapes that describe themselves",
  difficulty: "medium",
  access: "pro",
  concepts: ["inheritance", "super", "method-overriding", "polymorphism", "instanceof"],
  statement: `The starter has a \`Shape\` class and a \`Circle\` class that **extends** it. A \`Shape\` has a \`name\`, an \`area()\` that returns \`0\`, and a \`describe()\` that builds a sentence from the name and the area. \`Circle\` only replaces \`area()\`, and inherits \`describe()\`.

Finish \`Square\` the same way:

- \`new Square(side)\` is a \`Shape\` named \`"square"\` that stores \`side\`.
- \`area()\` returns \`side * side\`.
- \`describe()\` returns what \`Shape\`'s \`describe()\` returns, followed by \`", side "\` and the side. Call the parent's version with \`super.describe()\` instead of copying its code.

\`\`\`js
new Circle(1).describe();   // "circle with area 3.14"
new Square(2).describe();   // "square with area 4.00, side 2"
new Shape("blob").describe(); // "blob with area 0.00"
\`\`\`

The starter includes \`describeAll(specs)\`. Each spec is \`[kind, size]\`: \`"circle"\` and \`"square"\` make those shapes, and any other kind makes a plain \`Shape\` with that name. It returns every shape's \`describe()\`, or \`"not a Shape"\` for anything that is not an \`instanceof Shape\`. The tests call \`describeAll\`. Leave it as it is.

Right now any square crashes with a **ReferenceError**. Read the message: it tells you what a subclass constructor must do before it uses \`this\`.`,
  functionName: "describeAll",
  starter: `${SHAPE_AND_CIRCLE}
class Square extends Shape {
  constructor(side) {
    this.side = side;
    super("square");
  }

  // Add area() and describe() here.
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          ["circle", 1],
          ["square", 2],
        ],
      ],
      expected: ["circle with area 3.14", "square with area 4.00, side 2"],
    },
    { args: [[["square", 1.5]]], expected: ["square with area 2.25, side 1.5"] },
    { args: [[["blob", 0]]], expected: ["blob with area 0.00"] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "no shapes" },
    {
      args: [[["square", 0]]],
      expected: ["square with area 0.00, side 0"],
      label: "a square with no size",
    },
    {
      args: [
        [
          ["square", 3],
          ["circle", 2],
          ["triangle", 5],
          ["square", 10],
        ],
      ],
      expected: [
        "square with area 9.00, side 3",
        "circle with area 12.57",
        "triangle with area 0.00",
        "square with area 100.00, side 10",
      ],
      label: "a mixed list keeps its order",
    },
    {
      args: [[["circle", 0.5]]],
      expected: ["circle with area 0.79"],
      label: "circles are unchanged",
    },
  ],
  solution: `${SHAPE_AND_CIRCLE}
class Square extends Shape {
  constructor(side) {
    super("square");
    this.side = side;
  }

  area() {
    return this.side * this.side;
  }

  describe() {
    return \`\${super.describe()}, side \${this.side}\`;
  }
}
${DRIVER}`,
  explanation: `**\`super\` first.** In a class that \`extends\` another, the object is created by the parent's constructor. Until \`super(...)\` runs there is no object yet, so touching \`this\` before it throws \`ReferenceError: Must call super constructor in derived class before accessing 'this' or returning from derived constructor\` (in Chrome; other browsers word it differently). Call \`super("square")\` on the first line, then store \`side\`.

**Overriding.** \`Square\` defines its own \`area()\`. When the inherited \`describe()\` calls \`this.area()\`, JavaScript looks for \`area\` on the square first, finds \`Square\`'s version and uses it. That is **polymorphism**: one \`describe\` method, and each shape fills in its own area.

**Extending a method.** \`super.describe()\` runs the parent's \`describe\` with the same \`this\`, so it still uses the square's name and area. \`Square\` only adds the part that is new. If \`Shape\` later changes its sentence, squares follow automatically.

Every \`Circle\` and \`Square\` is also an \`instanceof Shape\`, because their prototypes chain up to \`Shape.prototype\`.`,
  alternative: {
    code: `${SHAPE_AND_CIRCLE}
class Square extends Shape {
  constructor(side) {
    super("square");
    this.side = side;
  }

  area() {
    return this.side ** 2;
  }

  describe() {
    const base = super.describe();
    return base + ", side " + this.side;
  }
}
${DRIVER}`,
    note: "The same design, written with ** (raise to a power) for the area and a separate variable for the parent's sentence. Any version that copied Shape's sentence into Square instead of calling super.describe() would pass these tests too, but would quietly go out of date the day the Shape sentence changes.",
  },
});
