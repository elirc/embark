import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call check. Leave it as it is.
const examples = {
  returnsNumber: () => 42,
  readsNull: () => {
    const user = null;
    return user.name;
  },
  negativePrice: () => {
    throw new RangeError("Price must be 0 or more, got -5");
  },
  missingName: () => {
    throw new Error("Name is required");
  },
};

function check(example, matcher) {
  return assertThrows(examples[example], matcher);
}
`;

export default defineChallenge({
  id: "assert-throws",
  track: "debugging-and-testing",
  title: "An assertion for errors",
  difficulty: "medium",
  access: "pro",
  concepts: ["testing-tools", "try-catch", "errors", "assertions"],
  statement: `Test libraries have an assertion that checks a function **throws**, like \`expect(fn).toThrow("...")\` in \`hoist/test\`. Build your own: \`assertThrows(fn, matcher)\` calls \`fn\` with no arguments and returns \`{ pass, message }\`.

| Situation | Result |
| --- | --- |
| \`fn\` does not throw | \`{ pass: false, message: "Expected the function to throw, but it did not." }\` |
| it throws and \`matcher\` is \`undefined\` | \`{ pass: true, message: "" }\` (any error will do) |
| \`matcher\` is a string | passes when the error's message **contains** it |
| \`matcher\` is an object \`{ name, message }\` | passes when the error's \`name\` equals \`matcher.name\` and its message contains \`matcher.message\`; either key may be left out, and then it is not checked |

When a check fails, the message says what was expected and what happened. Check the name first:

- name: \`Expected TypeError, but Error was thrown.\`
- message: \`Expected an error message containing "Email", but got "Name is required".\`

Every passing result has \`message: ""\`.

The starter has a classic bug for this kind of tool: a function that does **not** throw passes. It also ignores object matchers.

The starter includes \`check(example, matcher)\`, which picks one of four small example functions by name (\`"returnsNumber"\`, \`"readsNull"\`, \`"negativePrice"\`, \`"missingName"\`) and passes it to your \`assertThrows\`. The tests call \`check\`. Leave it as it is.

\`\`\`js
check("missingName");                        // { pass: true, message: "" }
check("returnsNumber");                      // { pass: false, message: "Expected the function to throw, but it did not." }
check("readsNull", { name: "TypeError" });   // { pass: true, message: "" }
\`\`\``,
  functionName: "check",
  starter: `function assertThrows(fn, matcher) {
  try {
    fn();
    throw new Error("Expected the function to throw, but it did not.");
  } catch (error) {
    if (typeof matcher === "string" && !error.message.includes(matcher)) {
      return {
        pass: false,
        message: \`Expected an error message containing "\${matcher}", but got "\${error.message}".\`,
      };
    }
    return { pass: true, message: "" };
  }
}
${DRIVER}`,
  visibleTests: [
    { args: ["missingName"], expected: { pass: true, message: "" } },
    {
      args: ["returnsNumber"],
      expected: { pass: false, message: "Expected the function to throw, but it did not." },
    },
    { args: ["negativePrice", "0 or more"], expected: { pass: true, message: "" } },
  ],
  hiddenTests: [
    {
      args: ["missingName", "Email"],
      expected: {
        pass: false,
        message: 'Expected an error message containing "Email", but got "Name is required".',
      },
      label: "the message does not match",
    },
    {
      args: ["readsNull", { name: "TypeError" }],
      expected: { pass: true, message: "" },
      label: "matching the error's name",
    },
    {
      args: ["missingName", { name: "TypeError" }],
      expected: { pass: false, message: "Expected TypeError, but Error was thrown." },
      label: "the wrong kind of error",
    },
    {
      args: ["negativePrice", { name: "RangeError", message: "got -5" }],
      expected: { pass: true, message: "" },
      label: "name and message both match",
    },
    {
      args: ["negativePrice", { name: "RangeError", message: "too high" }],
      expected: {
        pass: false,
        message:
          'Expected an error message containing "too high", but got "Price must be 0 or more, got -5".',
      },
      label: "right name, wrong message",
    },
    {
      args: ["returnsNumber", "anything"],
      expected: { pass: false, message: "Expected the function to throw, but it did not." },
      label: "a matcher cannot rescue a function that returns",
    },
  ],
  solution: `function assertThrows(fn, matcher) {
  let threw = false;
  let thrown;
  try {
    fn();
  } catch (error) {
    threw = true;
    thrown = error;
  }
  if (!threw) {
    return { pass: false, message: "Expected the function to throw, but it did not." };
  }

  const wanted = typeof matcher === "string" ? { message: matcher } : (matcher ?? {});
  if (wanted.name !== undefined && thrown.name !== wanted.name) {
    return { pass: false, message: \`Expected \${wanted.name}, but \${thrown.name} was thrown.\` };
  }
  if (wanted.message !== undefined && !thrown.message.includes(wanted.message)) {
    return {
      pass: false,
      message: \`Expected an error message containing "\${wanted.message}", but got "\${thrown.message}".\`,
    };
  }
  return { pass: true, message: "" };
}
${DRIVER}`,
  explanation: `The starter threw its own "did not throw" error **inside** the \`try\` block, so its own \`catch\` caught it and treated it like the error it was looking for. With no matcher (or a matcher that happens to fit its own message), a function that returns normally passed. A test tool that cannot fail is worse than none, because it gives you false confidence.

The solution keeps the two questions apart:

1. **Did it throw?** The \`try\` block contains only the call to \`fn\`. The \`catch\` only records what was thrown. After the \`try...catch\`, nothing thrown means a failed assertion.
2. **Is it the right error?** Turning a string matcher into \`{ message: matcher }\` and a missing one into \`{}\` means one set of checks handles all three shapes. Each check runs only when its key is there.

Checking the name before the message gives the most useful report first: "you got the wrong kind of error" says more than "the text is different".

The same rule helps in your own code: keep a \`try\` block as small as you can, so the \`catch\` only handles the errors you meant it to.`,
  alternative: {
    code: `function assertThrows(fn, matcher = {}) {
  try {
    fn();
  } catch (error) {
    const { name, message } = typeof matcher === "string" ? { message: matcher } : matcher;
    if (name !== undefined && error.name !== name) {
      return { pass: false, message: \`Expected \${name}, but \${error.name} was thrown.\` };
    }
    if (message !== undefined && !error.message.includes(message)) {
      return {
        pass: false,
        message: \`Expected an error message containing "\${message}", but got "\${error.message}".\`,
      };
    }
    return { pass: true, message: "" };
  }
  return { pass: false, message: "Expected the function to throw, but it did not." };
}
${DRIVER}`,
    note: "The checks can live inside catch as long as the try block holds only the call. If fn returns, the code skips catch and reaches the last line. The default parameter = {} covers a missing matcher.",
  },
});
