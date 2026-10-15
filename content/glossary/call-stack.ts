import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "call-stack",
  title: "Call stack",
  definition:
    "The list of function calls that have started but not finished yet. Each call gets a frame holding its own parameters and variables. A new call goes on top; when a call returns, its frame comes off and the call below carries on.",
  example: {
    files: {
      "main.js":
        'function inner() {\n  console.log("inner runs on top of outer");\n}\nfunction outer() {\n  console.log("outer starts");\n  inner();\n  console.log("outer carries on");\n}\nouter();\n',
    },
    mode: "console",
  },
  mistakes: [
    "Thinking a function stops for good when it calls another. It waits on the stack and carries on after the call returns.",
    "Letting recursion run without a base case, which fills the stack: a [stack overflow](/reference/stack-overflow).",
  ],
  lessons: [
    "functions/scope",
    "functions/recursion",
    "async/call-stack-and-event-loop",
    "debugging-and-testing/stack-traces",
  ],
});
