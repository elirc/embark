import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "strict-mode",
  title: "Strict mode",
  definition:
    'A stricter set of JavaScript rules that turns some silent mistakes into errors. Modules, classes and every Hoist program always use it. Two of its rules: a plain function call gets `undefined` as [`this`](/reference/this) instead of the global object, and assigning to a property that cannot change throws a TypeError instead of doing nothing. Old scripts turn it on with the line `"use strict";` at the top.',
  example: {
    files: {
      "main.js":
        "function whoIsThis() {\n  return this;\n}\nconsole.log(whoIsThis());\nconsole.log(typeof this);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Copying old code that relies on `this` being the global `window` in a plain call. In strict mode it is `undefined`, so `this.something` throws a TypeError.",
    "Thinking strict mode must be switched on in Hoist. Every program here runs as a module, and modules are always strict.",
  ],
  lessons: ["objects-and-classes/this"],
});
