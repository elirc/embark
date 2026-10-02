import { defineChallenge } from "@/lib/content/define";

const HELPERS = `// Two callback-style functions. Leave everything below as it is.
// When they finish, they call callback(error) or callback(null, result).
function divideLater(a, b, callback) {
  queueMicrotask(() => {
    if (b === 0) {
      callback(new Error("Cannot divide by zero"));
    } else {
      callback(null, a / b);
    }
  });
}

function joinLater(first, second, separator, callback) {
  queueMicrotask(() => {
    callback(null, first + separator + second);
  });
}

// The tests call useBoth.
async function useBoth(a, b) {
  const divide = promisify(divideLater);
  const join = promisify(joinLater);
  try {
    const quotient = await divide(a, b);
    const sum = await join(String(a), String(b), " / ");
    return \`\${sum} = \${quotient}\`;
  } catch (error) {
    return \`error: \${error.message}\`;
  }
}
`;

export default defineChallenge({
  id: "promisify",
  track: "async",
  title: "From callbacks to promises",
  difficulty: "medium",
  access: "pro",
  concepts: ["callbacks", "promises", "higher-order-functions", "rest-parameters"],
  statement: `Older JavaScript code reports results through a callback instead of a promise. By convention the callback comes **last**, and is called as \`callback(error)\` when something went wrong or \`callback(null, result)\` when it worked. The starter has two functions like that:

\`\`\`js
divideLater(6, 3, (error, result) => console.log(result)); // 2, a moment later
joinLater("6", "3", " / ", (error, result) => console.log(result)); // "6 / 3"
\`\`\`

Write \`promisify(fn)\`. It takes a callback-style function and returns a **new function** that:

- takes the same arguments as \`fn\`, but without the callback;
- calls \`fn\` with those arguments plus a callback of its own;
- returns a promise that rejects with the error, or fulfils with the result.

It must work for any number of arguments: \`divideLater\` takes two before its callback, \`joinLater\` takes three.

The tests call \`useBoth(a, b)\`, which promisifies both functions and uses them with \`await\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`useBoth(6, 3)\` | \`"6 / 3 = 2"\` |
| \`useBoth(6, 0)\` | \`"error: Cannot divide by zero"\` |`,
  functionName: "useBoth",
  starter: `function promisify(fn) {
  return (...args) => {
    // Call fn with args and one more argument: a callback.
    // Return a promise that settles when that callback is called.
  };
}

${HELPERS}`,
  visibleTests: [
    { args: [6, 3], expected: "6 / 3 = 2" },
    { args: [6, 0], expected: "error: Cannot divide by zero" },
  ],
  hiddenTests: [
    { args: [1, 4], expected: "1 / 4 = 0.25", label: "a decimal result" },
    { args: [0, 5], expected: "0 / 5 = 0", label: "a result of 0 is still a result" },
    { args: [-9, 3], expected: "-9 / 3 = -3", label: "a negative number" },
    { args: [0, 0], expected: "error: Cannot divide by zero", label: "zero divided by zero" },
  ],
  solution: `function promisify(fn) {
  return (...args) =>
    new Promise((resolve, reject) => {
      fn(...args, (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      });
    });
}

${HELPERS}`,
  explanation: `\`promisify\` is a **higher-order function**: it takes a function and returns a new one. Three pieces of syntax do the work:

- \`(...args) =>\` is a rest parameter: the new function collects however many arguments it gets into the array \`args\`.
- \`fn(...args, callback)\` spreads them back out and adds the callback as the last argument, where callback-style functions expect it.
- \`new Promise((resolve, reject) => ...)\` is the bridge. The callback decides how the promise settles: an error rejects it, anything else fulfils it with the result.

The callback is a closure: it can call \`resolve\` and \`reject\` long after \`new Promise\` has returned, whenever \`fn\` gets round to calling it.

\`if (error)\` works because callback-style code passes \`null\` (falsy) when there is no error. Checking \`result\` instead would be a bug: a result of \`0\`, as in \`useBoth(0, 5)\`, is falsy too.

Wrapping a callback API once like this is a common first step when you modernise old code: every caller can then use \`await\` and \`try\`/\`catch\`.`,
  alternative: {
    code: `function promisify(fn) {
  return function (...args) {
    return new Promise((resolve, reject) => {
      const callback = (error, result) => (error ? reject(error) : resolve(result));
      fn(...args, callback);
    });
  };
}

${HELPERS}`,
    note: "The same idea with a function expression and a named callback. Giving the callback its own name makes the order easy to read: build it first, then pass it as fn's last argument.",
  },
});
