import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "method-overriding",
  title: "Method overriding",
  definition:
    "Giving a [subclass](/reference/subclass) its own version of a method it would otherwise inherit. JavaScript looks for a method on the object's own class first, so the subclass's version wins. `super.name(...)` still reaches the parent's version.",
  example: {
    files: {
      "main.js":
        'class Bell {\n  ring() {\n    return "ding";\n  }\n}\n\nclass DoorBell extends Bell {\n  ring() {\n    return "ding dong";\n  }\n}\n\nconsole.log(new Bell().ring());\nconsole.log(new DoorBell().ring());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Misspelling the method name in the subclass. That adds a second method instead of overriding the first.",
  ],
  lessons: ["objects-and-classes/inheritance"],
});
