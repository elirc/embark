import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call logSession. Leave everything below this line as it is.
function makeCalculator() {
  return {
    total: 0,
    add(n) {
      this.total = this.total + n;
      return this.total;
    },
    times(n) {
      this.total = this.total * n;
      return this.total;
    },
    divide(n) {
      if (n === 0) {
        throw new Error("Cannot divide by zero");
      }
      this.total = this.total / n;
      return this.total;
    },
    clear() {
      this.total = 0;
      return this.total;
    },
    addAll(...numbers) {
      for (const n of numbers) {
        this.add(n);
      }
      return this.total;
    },
  };
}

function logSession(steps) {
  const calc = makeCalculator();
  const logged = withLogging(calc);
  const thrown = [];
  for (const [method, ...args] of steps) {
    try {
      logged[method](...args);
    } catch (error) {
      thrown.push(error.message);
    }
  }
  return {
    calls: logged.calls,
    total: calc.total,
    thrown,
    calcKeys: Object.keys(calc),
  };
}
`;

const CALC_KEYS = ["total", "add", "times", "divide", "clear", "addAll"];

export default defineChallenge({
  id: "call-logger",
  track: "objects-and-classes",
  title: "Wrap an object to log its calls",
  difficulty: "hard",
  access: "pro",
  concepts: ["this", "call-apply-bind", "composition", "delegation", "rest-parameters", "errors"],
  statement: `Sometimes you want to watch how an object is used without changing the object. One way is a **wrapper**: a second object with the same methods, each of which records the call and then **delegates** (hands the work on) to the original.

Write \`withLogging(obj)\`. It returns a new object that has:

- one method for every method (function-valued property) of \`obj\`. Calling it calls the original method **with \`this\` set to \`obj\`** and the same arguments, and returns what the original returned;
- a \`calls\` array, with one record added per call, in order: \`{ method, args, result }\`, where \`args\` is an array of the arguments;
- if the original method throws, the record is \`{ method, args, error }\` with the error's \`message\`, and the error is thrown again so the caller still sees it.

\`obj\` itself must not change: no new properties on it. Every wrapper keeps its own \`calls\`.

\`\`\`js
const calc = makeCalculator();      // total starts at 0
const logged = withLogging(calc);
logged.add(5);                      // 5
logged.times(3);                    // 15
console.log(calc.total);            // 15: the real calculator did the work
console.log(logged.calls);
// [{ method: "add", args: [5], result: 5 }, { method: "times", args: [3], result: 15 }]
\`\`\`

The calculator's methods use \`this.total\`, so they only work when \`this\` is the calculator. A method taken off its object and called on its own loses its \`this\`. \`fn.call(thisValue, ...args)\` calls \`fn\` with the \`this\` you choose.

The starter includes \`makeCalculator()\` and \`logSession(steps)\`. Each step is a method name followed by its arguments, such as \`["add", 5]\`. \`logSession\` wraps a new calculator, runs the steps through the wrapper (catching any errors), and returns the \`calls\`, the calculator's \`total\`, the error messages it caught as \`thrown\`, and \`calcKeys\`, the calculator's own keys. The tests call \`logSession\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`logSession([["add", 5], ["times", 3]])\` | \`{ calls: [{ method: "add", args: [5], result: 5 }, { method: "times", args: [3], result: 15 }], total: 15, thrown: [], calcKeys: ["total", "add", "times", "divide", "clear", "addAll"] }\` |`,
  functionName: "logSession",
  starter: `function withLogging(obj) {
  const wrapper = { calls: [] };
  for (const [name, member] of Object.entries(obj)) {
    if (typeof member !== "function") {
      continue;
    }
    wrapper[name] = (...args) => {
      const result = member(...args);
      wrapper.calls.push({ method: name, args, result });
      return result;
    };
  }
  return wrapper;
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          ["add", 5],
          ["times", 3],
        ],
      ],
      expected: {
        calls: [
          { method: "add", args: [5], result: 5 },
          { method: "times", args: [3], result: 15 },
        ],
        total: 15,
        thrown: [],
        calcKeys: CALC_KEYS,
      },
    },
    {
      args: [
        [
          ["add", 10],
          ["divide", 0],
          ["divide", 4],
        ],
      ],
      expected: {
        calls: [
          { method: "add", args: [10], result: 10 },
          { method: "divide", args: [0], error: "Cannot divide by zero" },
          { method: "divide", args: [4], result: 2.5 },
        ],
        total: 2.5,
        thrown: ["Cannot divide by zero"],
        calcKeys: CALC_KEYS,
      },
    },
  ],
  hiddenTests: [
    {
      args: [[]],
      expected: { calls: [], total: 0, thrown: [], calcKeys: CALC_KEYS },
      label: "no calls, and a fresh log for every wrapper",
    },
    {
      args: [[["addAll", 1, 2, 3], ["clear"]]],
      expected: {
        calls: [
          { method: "addAll", args: [1, 2, 3], result: 6 },
          { method: "clear", args: [], result: 0 },
        ],
        total: 0,
        thrown: [],
        calcKeys: CALC_KEYS,
      },
      label: "several arguments, then none",
    },
    {
      args: [
        [
          ["divide", 0],
          ["divide", 0],
        ],
      ],
      expected: {
        calls: [
          { method: "divide", args: [0], error: "Cannot divide by zero" },
          { method: "divide", args: [0], error: "Cannot divide by zero" },
        ],
        total: 0,
        thrown: ["Cannot divide by zero", "Cannot divide by zero"],
        calcKeys: CALC_KEYS,
      },
      label: "every error is logged and thrown again",
    },
    {
      args: [
        [
          ["add", 2],
          ["times", 5],
          ["add", -4],
          ["divide", 2],
        ],
      ],
      expected: {
        calls: [
          { method: "add", args: [2], result: 2 },
          { method: "times", args: [5], result: 10 },
          { method: "add", args: [-4], result: 6 },
          { method: "divide", args: [2], result: 3 },
        ],
        total: 3,
        thrown: [],
        calcKeys: CALC_KEYS,
      },
      label: "a longer session",
    },
  ],
  solution: `function withLogging(obj) {
  const wrapper = { calls: [] };
  for (const [name, member] of Object.entries(obj)) {
    if (typeof member !== "function") {
      continue;
    }
    wrapper[name] = (...args) => {
      let result;
      try {
        result = member.call(obj, ...args);
      } catch (error) {
        wrapper.calls.push({ method: name, args, error: error.message });
        throw error;
      }
      wrapper.calls.push({ method: name, args, result });
      return result;
    };
  }
  return wrapper;
}
${DRIVER}`,
  explanation: `**The lost \`this\`.** \`Object.entries\` hands over each method as a bare function, \`member\`. Calling \`member(...args)\` has nothing before the dot, so inside \`add\`, \`this\` is \`undefined\` and \`this.total\` throws a TypeError. That is the starter's bug. \`member.call(obj, ...args)\` calls the same function with \`this\` set to the original object, so the real calculator does the work. \`member.apply(obj, args)\` does the same with the arguments as one array.

**Delegation.** The wrapper holds no total of its own; it forwards every call to \`obj\`. Even \`addAll\`, which calls \`this.add\` internally, works, because its \`this\` is the real calculator. Those inner calls are not logged: only calls made through the wrapper are.

**Errors.** \`try\` runs the original; \`catch\` records the message and then \`throw error\` passes the same error on, so callers behave exactly as if there were no wrapper.

**Leaving \`obj\` alone.** Everything new lives on \`wrapper\`, and \`calls\` is created inside \`withLogging\`, so each wrapper has its own log. A \`calls\` array declared outside the function would be shared by every wrapper and keep growing from one test to the next.

The arrow functions are a good fit here: they get \`name\`, \`member\` and \`wrapper\` from the loop through closures, and they do not need a \`this\` of their own.`,
  alternative: {
    code: `function withLogging(obj) {
  const calls = [];
  const wrapper = { calls };
  for (const name of Object.keys(obj)) {
    if (typeof obj[name] !== "function") {
      continue;
    }
    wrapper[name] = function (...args) {
      const record = { method: name, args };
      calls.push(record);
      try {
        record.result = obj[name](...args);
        return record.result;
      } catch (error) {
        record.error = error.message;
        throw error;
      }
    };
  }
  return wrapper;
}
${DRIVER}`,
    note: "Calling `obj[name](...args)` is a method call on obj, so `this` is right without `call`. The record is pushed first and then given either a result or an error, so there is only one push for both outcomes. Only own properties are wrapped here and in the main solution; methods a class puts on its prototype would need `Object.getPrototypeOf(obj)` as well.",
  },
});
