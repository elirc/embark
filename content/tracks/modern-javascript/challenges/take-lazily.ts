import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call takeReport. Leave it as it is.
function takeReport(n, items) {
  let pulled = 0;
  function* source() {
    for (const item of items) {
      pulled += 1;
      yield item;
    }
  }
  const taken = [...take(n, source())];
  return { taken, pulled };
}
`;

export default defineChallenge({
  id: "take-lazily",
  track: "modern-javascript",
  title: "Take only what you need",
  difficulty: "medium",
  access: "pro",
  concepts: ["generators", "iterators", "lazy-evaluation", "for-of"],
  statement: `Write a generator function \`take(n, iterable)\` that yields the first \`n\` values of any iterable, then stops. If the iterable has fewer than \`n\` values, it yields all of them. A count of \`0\` or less yields nothing.

The catch: \`take\` must be **lazy**. It may only ask the iterable for the values it actually hands out, never one extra. Some iterables are endless, and some do real work (read a file, call a server) for every value, so pulling one too many costs something.

The starter includes \`takeReport(n, items)\`, which feeds \`take\` from a generator that counts how many values were **pulled** from it, and returns what was taken and that count. The tests call \`takeReport\`. Leave it as it is.

\`\`\`js
takeReport(2, ["a", "b", "c", "d"]); // { taken: ["a", "b"], pulled: 2 }
takeReport(5, [1, 2, 3]);            // { taken: [1, 2, 3], pulled: 3 }
\`\`\`

The starter takes the right values, but its \`pulled\` count is one too high. Work out which line asks for that extra value.`,
  functionName: "takeReport",
  starter: `function* take(n, iterable) {
  let count = 0;
  for (const item of iterable) {
    if (count >= n) {
      return;
    }
    yield item;
    count += 1;
  }
}
${DRIVER}`,
  visibleTests: [
    { args: [2, ["a", "b", "c", "d"]], expected: { taken: ["a", "b"], pulled: 2 } },
    { args: [5, [1, 2, 3]], expected: { taken: [1, 2, 3], pulled: 3 } },
  ],
  hiddenTests: [
    { args: [0, [1, 2]], expected: { taken: [], pulled: 0 }, label: "take nothing" },
    { args: [3, []], expected: { taken: [], pulled: 0 }, label: "an empty source" },
    { args: [1, ["only"]], expected: { taken: ["only"], pulled: 1 }, label: "exactly enough" },
    {
      args: [3, [10, 20, 30, 40, 50]],
      expected: { taken: [10, 20, 30], pulled: 3 },
      label: "stop as soon as the third value is out",
    },
    { args: [-1, [1]], expected: { taken: [], pulled: 0 }, label: "a negative count" },
  ],
  solution: `function* take(n, iterable) {
  if (n <= 0) {
    return;
  }
  let count = 0;
  for (const item of iterable) {
    yield item;
    count += 1;
    if (count === n) {
      return;
    }
  }
}
${DRIVER}`,
  explanation: `\`for (const item of iterable)\` asks the iterable for its next value **at the top of every pass**, before the body runs. In the starter, the check \`count >= n\` sits inside the body, so by the time it says "stop", the loop has already pulled value number \`n + 1\`. With \`n\` set to \`0\` it pulls one value it never uses.

The solution moves the check to **after** the \`yield\`: once the \`n\`th value is out, it returns before the loop can ask for another. The guard at the top handles \`0\` and negative counts without touching the iterable at all.

\`return\` inside a \`for...of\` loop also tells the source it is no longer needed (the loop calls the iterator's \`return()\` method), so a generator source gets the chance to clean up.`,
  alternative: {
    code: `function* take(n, iterable) {
  const iterator = iterable[Symbol.iterator]();
  for (let i = 0; i < n; i += 1) {
    const step = iterator.next();
    if (step.done) {
      return;
    }
    yield step.value;
  }
}
${DRIVER}`,
    note: "Drive the iterator protocol by hand: get the iterator with Symbol.iterator and call next() only while fewer than n values are out. Each next() is one pull, so the count is easy to see. Unlike for...of, this version does not call the source's return() when it stops early.",
  },
});
