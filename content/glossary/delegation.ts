import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "delegation",
  title: "Object delegation",
  definition:
    "Handing a job to another object instead of doing it yourself. In `shine() { return this.battery.use(10); }` a torch delegates to the battery it holds. Delegation is how [composition](/reference/composition) gets work done.",
  example: {
    files: {
      "main.js":
        'const printer = {\n  print(text) {\n    return `[printed] ${text}`;\n  },\n};\n\nconst office = {\n  printer,\n  report() {\n    return this.printer.print("sales report");\n  },\n};\n\nconsole.log(office.report());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Calling `this.print()` when the method lives on a part: write `this.printer.print()` to reach the part first.",
  ],
  lessons: ["objects-and-classes/composition"],
});
