import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call useSpy. Leave it as it is.
// It spies on a calculator method that uses this, calls it with each list of
// arguments, and reports what the spy recorded before and after reset().
function useSpy(callList) {
  const calculator = {
    scale: 10,
    divide: spy(function (a, b) {
      if (b === 0) {
        throw new RangeError("Cannot divide by zero");
      }
      return (this.scale * a) / b;
    }),
  };
  const thrown = [];
  for (const args of callList) {
    try {
      calculator.divide(...args);
    } catch (error) {
      thrown.push(error.message);
    }
  }
  const watched = calculator.divide;
  const report = {
    callCount: watched.callCount,
    calls: watched.calls,
    results: watched.results,
    thrown,
  };
  watched.reset();
  report.afterReset = [watched.callCount, watched.calls.length, watched.results.length];
  return report;
}
`;

export default defineChallenge({
  id: "spy-function",
  track: "debugging-and-testing",
  title: "A spy for your tests",
  difficulty: "medium",
  access: "pro",
  concepts: ["unit-test", "higher-order-function", "call-apply-bind", "this", "try-catch"],
  statement: `Tests often need to know **how** a function was used: how many times, with which arguments, and what happened. A **spy** wraps a function and records every call, while still doing the real work.

Write \`spy(fn)\`. It returns a new function, \`watched\`, that:

- calls \`fn\` with the same arguments **and the same \`this\`**, and returns what \`fn\` returned;
- if \`fn\` throws, records it and throws the same error again, so the caller still sees it;
- has these properties, kept up to date:
  - \`callCount\`: how many calls so far;
  - \`calls\`: one array of arguments per call, in order;
  - \`results\`: one record per call, \`{ returned: value }\` or \`{ threw: message }\`;
- has a \`reset()\` method that starts the records again from nothing. Arrays handed out **before** the reset must not change.

Functions are objects, so you can add properties to \`watched\` like to any object. A spy must use a \`function\` (not an arrow) to receive the caller's \`this\`, and \`fn.apply(this, args)\` or \`fn.call(this, ...args)\` passes it on.

The starter includes \`useSpy(callList)\`, which spies on a calculator method that needs \`this\`, calls it with each argument list, and reports the records before and after a reset. The tests call \`useSpy\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`useSpy([[1, 2]])\` | \`{ callCount: 1, calls: [[1, 2]], results: [{ returned: 5 }], thrown: [], afterReset: [0, 0, 0] }\` |
| \`useSpy([[3, 0]])\` | \`{ callCount: 1, calls: [[3, 0]], results: [{ threw: "Cannot divide by zero" }], thrown: ["Cannot divide by zero"], afterReset: [0, 0, 0] }\` |`,
  functionName: "useSpy",
  starter: `function spy(fn) {
  // 1. watched must be a function (not an arrow) so it receives the caller's this.
  // 2. Record the arguments, call fn with this and the arguments inside try/catch,
  //    record the result or the error message, and return or throw again.
  // 3. Keep callCount, calls and results as properties of watched.
  // 4. reset() gives watched brand-new empty arrays and a count of 0.
  const watched = (...args) => fn(...args);
  watched.callCount = 0;
  watched.calls = [];
  watched.results = [];
  watched.reset = () => {};
  return watched;
}

${DRIVER}`,
  visibleTests: [
    {
      args: [[[1, 2]]],
      expected: { callCount: 1, calls: [[1, 2]], results: [{ returned: 5 }], thrown: [], afterReset: [0, 0, 0] },
    },
    {
      args: [[[3, 0]]],
      expected: {
        callCount: 1,
        calls: [[3, 0]],
        results: [{ threw: "Cannot divide by zero" }],
        thrown: ["Cannot divide by zero"],
        afterReset: [0, 0, 0],
      },
    },
  ],
  hiddenTests: [
    {
      args: [[]],
      expected: { callCount: 0, calls: [], results: [], thrown: [], afterReset: [0, 0, 0] },
      label: "never called",
    },
    {
      args: [
        [
          [4, 5],
          [1, 0],
          [0, 3],
        ],
      ],
      expected: {
        callCount: 3,
        calls: [
          [4, 5],
          [1, 0],
          [0, 3],
        ],
        results: [{ returned: 8 }, { threw: "Cannot divide by zero" }, { returned: 0 }],
        thrown: ["Cannot divide by zero"],
        afterReset: [0, 0, 0],
      },
      label: "a mix of returns and throws, in order",
    },
    {
      args: [[[2]]],
      expected: {
        callCount: 1,
        calls: [[2]],
        results: [{ returned: Number.NaN }],
        thrown: [],
        afterReset: [0, 0, 0],
      },
      label: "a missing argument is recorded as missing",
    },
    {
      args: [[[6, 3, "extra"]]],
      expected: {
        callCount: 1,
        calls: [[6, 3, "extra"]],
        results: [{ returned: 20 }],
        thrown: [],
        afterReset: [0, 0, 0],
      },
      label: "extra arguments are recorded too",
    },
    {
      args: [
        [
          [9, 9],
          [9, 9],
        ],
      ],
      expected: {
        callCount: 2,
        calls: [
          [9, 9],
          [9, 9],
        ],
        results: [{ returned: 10 }, { returned: 10 }],
        thrown: [],
        afterReset: [0, 0, 0],
      },
      label: "the same call twice is two records",
    },
  ],
  solution: `function spy(fn) {
  function watched(...args) {
    watched.callCount++;
    watched.calls.push(args);
    try {
      const value = fn.apply(this, args);
      watched.results.push({ returned: value });
      return value;
    } catch (error) {
      watched.results.push({ threw: error.message });
      throw error;
    }
  }
  watched.reset = () => {
    watched.callCount = 0;
    watched.calls = [];
    watched.results = [];
  };
  watched.reset();
  return watched;
}

${DRIVER}`,
  explanation: `Three details separate a spy that works from one that only looks right.

1. **\`this\` must pass through.** The calculator's method reads \`this.scale\`. An arrow wrapper has no \`this\` of its own, and calling \`fn(...args)\` inside it calls \`fn\` as a plain function, so \`this.scale\` fails. A \`function\` wrapper receives the calculator as \`this\` when called as \`calculator.divide(...)\`, and \`fn.apply(this, args)\` hands it on.
2. **Errors must be recorded and re-thrown.** The \`catch\` writes the record, then \`throw error\` sends the very same error on. Swallowing it would change the behaviour of the code under test, which a spy must never do.
3. **Reset makes new arrays.** \`calls.length = 0\` would empty the array a test already holds, so the report taken before the reset would suddenly be empty. Assigning fresh arrays leaves old references alone. The same method also sets everything up at the start, so the two can never disagree.

A function declaration can refer to itself by name inside its body, which is how \`watched\` updates its own properties. Test libraries call this a "mock function" or "spy", and \`hoist/test\` style runners record calls the same way.`,
  alternative: {
    code: `function spy(fn) {
  const watched = function (...args) {
    const record = (result) => {
      watched.callCount = watched.calls.push(args);
      watched.results.push(result);
    };
    let value;
    try {
      value = fn.call(this, ...args);
    } catch (error) {
      record({ threw: error.message });
      throw error;
    }
    record({ returned: value });
    return value;
  };
  watched.reset = () => Object.assign(watched, { callCount: 0, calls: [], results: [] });
  watched.reset();
  return watched;
}

${DRIVER}`,
    note: "One small helper writes a call and its result together, so the lists can never get out of step; push returns the new length, which is the call count. reset uses Object.assign to put fresh arrays on the spy in one line.",
  },
});
