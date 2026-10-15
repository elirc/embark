import { defineChallenge } from "@/lib/content/define";

const CODE = `// Leave everything below as it is.
// The real price function: bulk orders of 10 or more save 10% (rounded),
// the coupon "FIVE" saves 500 more, and the saving never exceeds the subtotal.
function quote(qty, unitCents, coupon) {
  if (qty < 1) {
    throw new RangeError("qty must be at least 1");
  }
  const subtotal = qty * unitCents;
  let saved = qty >= 10 ? Math.round(subtotal / 10) : 0;
  if (coupon === "FIVE") {
    saved += 500;
  }
  saved = Math.min(saved, subtotal);
  return { total: subtotal - saved, saved };
}

// Mutants: copies of quote with one small change each.
const MUTANTS = {
  "bulk-from-11": (qty, unitCents, coupon) => {
    if (qty < 1) {
      throw new RangeError("qty must be at least 1");
    }
    const subtotal = qty * unitCents;
    let saved = qty > 10 ? Math.round(subtotal / 10) : 0;
    if (coupon === "FIVE") {
      saved += 500;
    }
    saved = Math.min(saved, subtotal);
    return { total: subtotal - saved, saved };
  },
  "no-cap": (qty, unitCents, coupon) => {
    if (qty < 1) {
      throw new RangeError("qty must be at least 1");
    }
    const subtotal = qty * unitCents;
    let saved = qty >= 10 ? Math.round(subtotal / 10) : 0;
    if (coupon === "FIVE") {
      saved += 500;
    }
    return { total: subtotal - saved, saved };
  },
  "coupon-ignored": (qty, unitCents) => {
    if (qty < 1) {
      throw new RangeError("qty must be at least 1");
    }
    const subtotal = qty * unitCents;
    const saved = Math.min(qty >= 10 ? Math.round(subtotal / 10) : 0, subtotal);
    return { total: subtotal - saved, saved };
  },
  "floor-rounding": (qty, unitCents, coupon) => {
    if (qty < 1) {
      throw new RangeError("qty must be at least 1");
    }
    const subtotal = qty * unitCents;
    let saved = qty >= 10 ? Math.floor(subtotal / 10) : 0;
    if (coupon === "FIVE") {
      saved += 500;
    }
    saved = Math.min(saved, subtotal);
    return { total: subtotal - saved, saved };
  },
  "no-throw": (qty, unitCents, coupon) => {
    if (qty < 1) {
      return { total: 0, saved: 0 };
    }
    return quote(qty, unitCents, coupon);
  },
  "keys-swapped": (qty, unitCents, coupon) => {
    const { total, saved } = quote(qty, unitCents, coupon);
    return { saved, total };
  },
};
`;

const ALL = ["bulk-from-11", "no-cap", "coupon-ignored", "floor-rounding", "no-throw", "keys-swapped"];
const bulk = { args: [10, 100, ""], expected: { total: 900, saved: 100 } };
const half = { args: [15, 3, ""], expected: { total: 40, saved: 5 } };
const zero = { args: [0, 100, ""], throws: "RangeError" };
const small = { args: [2, 100, "FIVE"], expected: { total: 0, saved: 200 } };

export default defineChallenge({
  id: "surviving-mutants",
  track: "debugging-and-testing",
  title: "Would your tests catch it?",
  difficulty: "hard",
  access: "pro",
  concepts: ["mutation-testing", "unit-test", "deep-equality", "regression", "try-catch"],
  statement: `Passing tests prove little if they would also pass with a bug in the code. **Mutation testing** checks the tests themselves: it makes copies of the code with one small bug each (**mutants**), runs the tests against every copy, and counts how many copies the tests catch ("kill"). A mutant that passes every test **survives**: it is a bug your tests would miss.

The starter has a real price function, \`quote(qty, unitCents, coupon)\`, which returns \`{ total, saved }\` or throws a \`RangeError\`, and six mutants of it in \`MUTANTS\`. Write \`scoreTests(cases)\` for a list of test cases. A case is either:

- \`{ args, expected }\`: passes when calling the function with \`args\` returns a value **deeply equal** to \`expected\` (same keys and values, in any key order), without throwing;
- \`{ args, throws }\`: passes when the call throws an error whose \`name\` is \`throws\`.

The rules:

1. First run every case against the real \`quote\`. If any fail, the tests themselves are wrong: return \`{ valid: false, badCases }\`, the indexes of the failing cases.
2. Otherwise a mutant is **killed** if at least one case fails against it (a wrong value, a missing throw, or an unexpected throw), and **survives** if every case passes.
3. Return \`{ valid: true, killed, survived, score }\`: mutant names in the order of \`MUTANTS\`, and \`score\` as \`"<killed>/<number of mutants>"\`.

| Call | Returns |
| --- | --- |
| \`scoreTests([{ args: [2, 300, ""], expected: { total: 600, saved: 0 } }])\` | \`{ valid: true, killed: [], survived: ["bulk-from-11", "no-cap", "coupon-ignored", "floor-rounding", "no-throw", "keys-swapped"], score: "0/6" }\` |
| \`scoreTests([{ args: [10, 100, ""], expected: { total: 900, saved: 100 } }, { args: [15, 3, ""], expected: { total: 40, saved: 5 } }])\` | \`{ valid: true, killed: ["bulk-from-11", "floor-rounding"], survived: ["no-cap", "coupon-ignored", "no-throw", "keys-swapped"], score: "2/6" }\` |

One mutant, \`keys-swapped\`, only changes the order of the keys in the object it returns. It behaves exactly like the real code, so no correct test can kill it. Comparing results as JSON text would.`,
  functionName: "scoreTests",
  starter: `function scoreTests(cases) {
  // 1. Write a deep equality helper: primitives with ===, arrays item by item,
  //    plain objects by their keys in any order.
  // 2. Write passes(fn, testCase): call fn(...testCase.args) inside try/catch
  //    and decide using expected or throws.
  // 3. Check every case against quote first; collect the bad indexes.
  // 4. Then try every mutant in MUTANTS (Object.entries keeps their order).
  // This compares as JSON text and never checks the real code.
  const killed = [];
  const survived = [];
  for (const [name, fn] of Object.entries(MUTANTS)) {
    const caught = cases.some(
      (c) => JSON.stringify(fn(...c.args)) !== JSON.stringify(c.expected),
    );
    (caught ? killed : survived).push(name);
  }
  return { valid: true, killed, survived, score: \`\${killed.length}/6\` };
}

${CODE}`,
  visibleTests: [
    {
      args: [[{ args: [2, 300, ""], expected: { total: 600, saved: 0 } }]],
      expected: { valid: true, killed: [], survived: ALL, score: "0/6" },
    },
    {
      args: [[bulk, half]],
      expected: {
        valid: true,
        killed: ["bulk-from-11", "floor-rounding"],
        survived: ["no-cap", "coupon-ignored", "no-throw", "keys-swapped"],
        score: "2/6",
      },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: { valid: true, killed: [], survived: ALL, score: "0/6" }, label: "no tests catch nothing" },
    {
      args: [[zero]],
      expected: { valid: true, killed: ["no-throw"], survived: ALL.filter((n) => n !== "no-throw"), score: "1/6" },
      label: "a case that expects a throw",
    },
    {
      args: [[small]],
      expected: {
        valid: true,
        killed: ["no-cap", "coupon-ignored"],
        survived: ["bulk-from-11", "floor-rounding", "no-throw", "keys-swapped"],
        score: "2/6",
      },
      label: "a coupon on a small order",
    },
    {
      args: [[bulk, half, zero, small]],
      expected: {
        valid: true,
        killed: ["bulk-from-11", "no-cap", "coupon-ignored", "floor-rounding", "no-throw"],
        survived: ["keys-swapped"],
        score: "5/6",
      },
      label: "a strong suite: only the equivalent mutant survives",
    },
    {
      args: [[{ args: [1, 100, ""], expected: { total: 100, saved: 0 } }, { args: [1, 100, "FIVE"], expected: { total: -400, saved: 500 } }]],
      expected: { valid: false, badCases: [1] },
      label: "a case that is wrong about the real code",
    },
    {
      args: [[{ args: [0, 100, ""], throws: "TypeError" }, bulk, { args: [0, 5, ""], expected: { total: 0, saved: 0 } }]],
      expected: { valid: false, badCases: [0, 2] },
      label: "the wrong error type, and a value where the real code throws",
    },
  ],
  solution: `function sameValue(a, b) {
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return a === b;
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  return (
    keysA.length === keysB.length &&
    keysA.every((key) => Object.hasOwn(b, key) && sameValue(a[key], b[key]))
  );
}

function passes(fn, testCase) {
  try {
    const value = fn(...testCase.args);
    return testCase.throws === undefined && sameValue(value, testCase.expected);
  } catch (error) {
    return testCase.throws !== undefined && error.name === testCase.throws;
  }
}

function scoreTests(cases) {
  const badCases = [];
  cases.forEach((testCase, index) => {
    if (!passes(quote, testCase)) {
      badCases.push(index);
    }
  });
  if (badCases.length > 0) {
    return { valid: false, badCases };
  }
  const killed = [];
  const survived = [];
  for (const [name, mutant] of Object.entries(MUTANTS)) {
    const allPass = cases.every((testCase) => passes(mutant, testCase));
    (allPass ? survived : killed).push(name);
  }
  return { valid: true, killed, survived, score: \`\${killed.length}/\${killed.length + survived.length}\` };
}

${CODE}`,
  explanation: `The whole tool rests on one small function, \`passes(fn, testCase)\`, that says whether one test passes against one implementation. Getting it exactly right is the hard part:

- The call sits inside \`try\`, because both the real code and a mutant may throw. A case that expects a value fails if anything is thrown; a case that expects a throw fails if a value comes back, and also if the **wrong kind** of error is thrown.
- Results are compared by **deep equality**, key by key in any order. Comparing JSON text is the classic mistake here: \`{ total, saved }\` and \`{ saved, total }\` give different text, so a JSON comparison "kills" \`keys-swapped\`, a mutant that behaves exactly like the real code. Such a mutant is called **equivalent**, and no correct test can catch it.

Checking the cases against the real code first matters as much. A test that is wrong about the real code fails against every mutant too, and would "kill" all of them, giving a perfect score to a broken test suite.

Mutation scores answer a question that coverage cannot. Coverage says which lines ran; a mutation score says whether the tests would **notice** if those lines were wrong. Tools such as Stryker do this for JavaScript, with hundreds of automatic mutants (\`>=\` to \`>\`, \`round\` to \`floor\`, removed lines) per file.`,
  alternative: {
    code: `function scoreTests(cases) {
  const equal = (a, b) => {
    if (a === b) {
      return true;
    }
    if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
      return false;
    }
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((key) => Object.hasOwn(a, key) && Object.hasOwn(b, key) && equal(a[key], b[key]));
  };

  const outcome = (fn, args) => {
    try {
      return { value: fn(...args) };
    } catch (error) {
      return { error: error.name };
    }
  };

  const failures = (fn) =>
    cases
      .map((testCase, index) => {
        const result = outcome(fn, testCase.args);
        const ok =
          testCase.throws !== undefined
            ? result.error === testCase.throws
            : result.error === undefined && equal(result.value, testCase.expected);
        return ok ? -1 : index;
      })
      .filter((index) => index !== -1);

  const badCases = failures(quote);
  if (badCases.length > 0) {
    return { valid: false, badCases };
  }
  const names = Object.keys(MUTANTS);
  const killed = names.filter((name) => failures(MUTANTS[name]).length > 0);
  const survived = names.filter((name) => !killed.includes(name));
  return { valid: true, killed, survived, score: \`\${killed.length}/\${names.length}\` };
}

${CODE}`,
    note: "Turn each call into an outcome object (a value or an error name) first, then compare outcomes with what the case expects. One failures helper serves both jobs: listing bad cases for the real code, and deciding whether a mutant is killed.",
  },
});
