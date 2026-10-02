import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "instance",
  title: "Instance",
  definition:
    'An object made from a [class](/reference/class) with `new`. Each instance has its own properties (set by the constructor and class fields) and shares the class\'s methods through its [prototype](/reference/prototype). The console shows the class name in front: `Plant { name: "Fern" }`.',
  example: {
    files: {
      "main.js":
        'class Jar {\n  constructor(label) {\n    this.label = label;\n  }\n}\nconst lemon = new Jar("Lemon");\nconst mint = new Jar("Mint");\nconsole.log(lemon, mint);\nconsole.log(lemon instanceof Jar);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting two instances to share a property. Each `new` call makes a separate object; only the methods are shared.",
  ],
  lessons: ["objects-and-classes/classes"],
});
