import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call rangeList. Leave it as it is.
// It spreads range(start, end, step) into an array, and also takes the first
// three numbers of an endless range, which only works if range is lazy.
function rangeList(start, end, step) {
  let values;
  try {
    values = [...range(start, end, step)];
  } catch (error) {
    values = \`\${error.name}: \${error.message}\`;
  }
  const endless = [];
  for (const n of range(0, Infinity, 5)) {
    if (endless.length === 3) {
      break;
    }
    endless.push(n);
  }
  return { values, endless };
}
`;

export default defineChallenge({
  id: "range-generator",
  track: "modern-javascript",
  title: "A range you can loop over",
  difficulty: "easy",
  access: "pro",
  concepts: ["generator", "yield", "iterable", "range-error", "default-parameter"],
  statement: `Many languages have a \`range\` that counts for you. Write one as a **generator function**: \`function* range(start, end, step = 1)\`.

- It yields \`start\`, then \`start + step\`, and so on, stopping **before** it reaches \`end\`.
- A negative \`step\` counts down, still stopping before \`end\`.
- If \`step\` points away from \`end\` (or \`start\` is already past it), it yields nothing.
- A \`step\` of \`0\` would never end: throw a \`RangeError\` with the message \`"step cannot be 0"\`.

Because a generator only works out each number when asked, \`range(0, Infinity, 5)\` is fine, as long as the loop that reads it stops.

The starter includes \`rangeList(start, end, step)\`, which spreads your range into an array (or reports its error), and also reads the first three numbers of an endless range. The tests call \`rangeList\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`rangeList(0, 5, 1)\` | \`{ values: [0, 1, 2, 3, 4], endless: [0, 5, 10] }\` |
| \`rangeList(10, 0, -3)\` | \`{ values: [10, 7, 4, 1], endless: [0, 5, 10] }\` |
| \`rangeList(1, 4)\` | \`{ values: [1, 2, 3], endless: [0, 5, 10] }\` |`,
  functionName: "rangeList",
  starter: `function* range(start, end, step = 1) {
  // 1. A step of 0 should throw a RangeError, not quietly yield nothing.
  if (step === 0) {
    return;
  }
  // 2. This only counts up. Add the other direction: when step is
  //    negative, keep going while the number is above end.
  if (step > 0) {
    for (let n = start; n < end; n += step) {
      yield n;
    }
  }
}

${DRIVER}`,
  visibleTests: [
    { args: [0, 5, 1], expected: { values: [0, 1, 2, 3, 4], endless: [0, 5, 10] } },
    { args: [10, 0, -3], expected: { values: [10, 7, 4, 1], endless: [0, 5, 10] } },
    { args: [1, 4], expected: { values: [1, 2, 3], endless: [0, 5, 10] } },
  ],
  hiddenTests: [
    {
      args: [3, 3, 1],
      expected: { values: [], endless: [0, 5, 10] },
      label: "start equals end: nothing",
    },
    {
      args: [0, 10, -1],
      expected: { values: [], endless: [0, 5, 10] },
      label: "a step pointing away from end",
    },
    {
      args: [0, 5, 0],
      expected: { values: "RangeError: step cannot be 0", endless: [0, 5, 10] },
      label: "a step of 0",
    },
    {
      args: [0, 1, 0.25],
      expected: { values: [0, 0.25, 0.5, 0.75], endless: [0, 5, 10] },
      label: "a step smaller than 1",
    },
    {
      args: [-2, 3, 2],
      expected: { values: [-2, 0, 2], endless: [0, 5, 10] },
      label: "a step that jumps over end",
    },
    {
      args: [5, -5, -5],
      expected: { values: [5, 0], endless: [0, 5, 10] },
      label: "counting down stops before end",
    },
  ],
  solution: `function* range(start, end, step = 1) {
  if (step === 0) {
    throw new RangeError("step cannot be 0");
  }
  if (step > 0) {
    for (let n = start; n < end; n += step) {
      yield n;
    }
  } else {
    for (let n = start; n > end; n += step) {
      yield n;
    }
  }
}

${DRIVER}`,
  explanation: `\`function*\` makes a generator function. Calling it runs **none** of its body; it returns an iterator. Each time a loop asks for the next value, the body runs until the next \`yield\`, hands that value out, and pauses there. That is why the endless range works: the driver asks for three numbers and then \`break\`s, so the generator is never asked for a fourth. A version that built a whole array first would never finish that loop.

The starter only counts up, and it treats a step of \`0\` as "nothing to do". Failing quietly hides the caller's mistake; a \`RangeError\` tells them at once.

Two loops cover the two directions. The condition decides when to stop: \`n < end\` when counting up and \`n > end\` when counting down. A single \`n !== end\` condition is a classic bug: \`range(-2, 3, 2)\` jumps from \`2\` to \`4\` and never equals \`3\`.

One detail about errors: the \`RangeError\` is thrown when the first value is asked for, not when \`range(...)\` is called, because the body does not start until then. Here the spread asks at once, so the driver catches it.`,
  alternative: {
    code: `function* range(start, end, step = 1) {
  if (step === 0) {
    throw new RangeError("step cannot be 0");
  }
  const before = (n) => (step > 0 ? n < end : n > end);
  for (let i = 0; before(start + i * step); i++) {
    yield start + i * step;
  }
}

${DRIVER}`,
    note: "Count steps instead of adding to a running number: start + i * step. With fractional steps this avoids rounding errors piling up over a long range, and one small helper holds the stop rule for both directions.",
  },
});
