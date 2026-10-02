import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "factory-method",
  title: "Factory method",
  definition:
    "A [static method](/reference/static-method) that builds and returns a new object of its class, often after converting its input. It gives the class extra, clearly named ways to create objects besides the constructor, like `Temperature.fromF(212)`.",
  example: {
    files: {
      "main.js":
        'class Point {\n  constructor(x, y) {\n    this.x = x;\n    this.y = y;\n  }\n\n  static fromText(text) {\n    const [x, y] = text.split(",");\n    return new Point(Number(x), Number(y));\n  }\n}\n\nconst p = Point.fromText("3,4");\nconsole.log(p.x + p.y);\n',
    },
    mode: "console",
  },
  mistakes: ["Returning the converted value instead of `new ClassName(...)` built from it."],
  lessons: ["objects-and-classes/private-and-static"],
});
