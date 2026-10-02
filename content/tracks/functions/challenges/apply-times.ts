import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "apply-times",
  track: "functions",
  title: "Apply it again",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "callbacks", "higher-order-functions", "loops"],
  statement: `Write \`applyTimes(fn, times, value)\`, a higher-order function: it takes another function, \`fn\`, as an argument. It calls \`fn\` on \`value\`, then calls \`fn\` again on that result, and so on, \`times\` calls in all, and returns the final result. With \`times\` equal to \`0\`, it returns \`value\` unchanged.

\`\`\`js
applyTimes(addBrackets, 3, "hi"); // "(((hi)))"
applyTimes(double, 3, 1);         // 8
\`\`\`

The starter gives you two callbacks, \`addBrackets\` and \`double\`, and \`nestAndDouble(word, times)\`, which uses \`applyTimes\` with each of them and joins the two results with a space. The tests call \`nestAndDouble\`. Leave it and the callbacks as they are.

| Call | Returns |
| --- | --- |
| \`nestAndDouble("hi", 3)\` | \`"(((hi))) 8"\` |
| \`nestAndDouble("x", 1)\` | \`"(x) 2"\` |`,
  functionName: "nestAndDouble",
  starter: `function applyTimes(fn, times, value) {
  // Call fn on value, then on that result, and so on: times calls in all.
  return fn(value);
}

const addBrackets = (text) => \`(\${text})\`;
const double = (n) => n * 2;

// The tests call nestAndDouble. Leave it as it is.
function nestAndDouble(word, times) {
  return \`\${applyTimes(addBrackets, times, word)} \${applyTimes(double, times, 1)}\`;
}
`,
  visibleTests: [
    { args: ["hi", 3], expected: "(((hi))) 8" },
    { args: ["x", 1], expected: "(x) 2" },
  ],
  hiddenTests: [
    { args: ["ok", 0], expected: "ok 1", label: "zero times leaves the value alone" },
    { args: ["a", 5], expected: "(((((a))))) 32", label: "five times" },
    { args: ["", 2], expected: "(()) 4", label: "an empty word" },
    {
      args: ["deep", 10],
      expected: "((((((((((deep)))))))))) 1024",
      label: "ten times",
    },
  ],
  solution: `function applyTimes(fn, times, value) {
  let result = value;
  for (let i = 0; i < times; i++) {
    result = fn(result);
  }
  return result;
}

const addBrackets = (text) => \`(\${text})\`;
const double = (n) => n * 2;

// The tests call nestAndDouble. Leave it as it is.
function nestAndDouble(word, times) {
  return \`\${applyTimes(addBrackets, times, word)} \${applyTimes(double, times, 1)}\`;
}
`,
  explanation: `Inside \`applyTimes\`, \`fn\` is just a parameter that happens to hold a function. Writing \`fn(result)\` calls whatever function the caller passed: \`addBrackets\` in one call, \`double\` in the other. A function passed in like this is a **callback**, and a function that takes or returns other functions is a **higher-order function**.

\`result\` starts as \`value\`, and each pass of the loop replaces it with \`fn(result)\`, so every call works on the output of the call before. When \`times\` is \`0\`, the loop never runs and \`value\` comes back unchanged.

Note that \`nestAndDouble\` passes \`addBrackets\`, not \`addBrackets()\`. Without brackets you hand over the function itself; with them you would call it straight away and pass its result.`,
  alternative: {
    code: `function applyTimes(fn, times, value) {
  if (times === 0) {
    return value;
  }
  return applyTimes(fn, times - 1, fn(value));
}

const addBrackets = (text) => \`(\${text})\`;
const double = (n) => n * 2;

// The tests call nestAndDouble. Leave it as it is.
function nestAndDouble(word, times) {
  return \`\${applyTimes(addBrackets, times, word)} \${applyTimes(double, times, 1)}\`;
}
`,
    note: "A recursive version: applying fn three times is applying it once now and then two more times to the result. The base case, zero times, returns the value as it is.",
  },
});
