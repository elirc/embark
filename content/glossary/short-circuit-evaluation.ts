import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "short-circuit-evaluation",
  title: "Short-circuit evaluation",
  definition:
    "`&&` and `||` stop as soon as the left side decides the answer: `&&` skips its right side when the left is falsy, and `||` skips it when the left is truthy. They give back the side they stopped at. This lets `&&` guard risky code, and `||` supply a default value.",
  example: {
    files: {
      "main.js":
        'const nickname = undefined;\nconsole.log(nickname !== undefined && nickname.length > 8);\nconst typed = "";\nconsole.log(typed || "Guest");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Putting the risky test first, as in `name.length > 3 && name !== undefined`. The left side runs first and can stop the program.",
    "Expecting `&&` and `||` to always give back `true` or `false`. With other values they give back one of their sides.",
  ],
  lessons: ["decisions-and-loops/logical-operators", "decisions-and-loops/truthy-and-falsy"],
});
