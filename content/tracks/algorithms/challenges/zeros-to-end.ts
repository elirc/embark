import { defineChallenge } from "@/lib/content/define";

/** 200,000 numbers where every third one is a zero. */
function bigList(): number[] {
  const list: number[] = [];
  for (let i = 0; i < 200_000; i += 1) {
    list.push(i % 3 === 0 ? 0 : (i % 97) + 1);
  }
  return list;
}

function moved(list: number[]): number[] {
  const kept = list.filter((n) => n !== 0);
  return [...kept, ...list.filter((n) => n === 0)];
}

/** The same fingerprint the driver computes for a big result. */
function fingerprint(list: number[]) {
  let checksum = 0;
  for (const n of list) checksum = (checksum * 31 + n) % 1_000_003;
  return { length: list.length, first: list[0], last: list[list.length - 1], checksum };
}

const BIG = bigList();

const DRIVER = `// The tests call moveReport. Leave everything below as it is.
// numbers is a list, or { size }: a big list built here, where every third
// number is a zero. For a big list the report shows a short fingerprint of the
// result (its length, first and last numbers, and a checksum) instead of every number.
function fingerprint(list) {
  let checksum = 0;
  for (const n of list) {
    checksum = (checksum * 31 + n) % 1000003;
  }
  return { length: list.length, first: list[0], last: list[list.length - 1], checksum };
}

function moveReport(numbers) {
  let list = [];
  if (Array.isArray(numbers)) {
    list = [...numbers];
  } else {
    for (let i = 0; i < numbers.size; i++) {
      list.push(i % 3 === 0 ? 0 : (i % 97) + 1);
    }
  }
  const returned = zerosToEnd(list);
  return { result: Array.isArray(numbers) ? list : fingerprint(list), sameArray: returned === list };
}
`;

export default defineChallenge({
  id: "zeros-to-end",
  track: "algorithms",
  title: "Zeros to the back",
  difficulty: "easy",
  access: "pro",
  concepts: ["two-pointers", "in-place", "array", "time-complexity"],
  statement: `A scoreboard keeps empty slots as \`0\`. Write \`zerosToEnd(numbers)\` that moves every \`0\` to the end of the array, keeping the other numbers in their original order.

Work **in place**: change the array you were given and return that same array, without building a second array. Aim for **O(n)** time and O(1) extra memory.

| Before | After |
| --- | --- |
| \`[0, 3, 0, 1, 2]\` | \`[3, 1, 2, 0, 0]\` |
| \`[4, 0, 0, 5]\` | \`[4, 5, 0, 0]\` |
| \`[7, 8]\` | \`[7, 8]\` |

The starter includes \`moveReport(numbers)\`, which calls your function on a copy (or on a big list it builds) and reports the array afterwards and whether you returned that same array. The tests call \`moveReport\`. Leave it as it is.

Constraints: up to 200,000 numbers. \`splice\` inside a loop moves every later item each time it is called, which is O(n²) overall: far too slow for the largest hidden test.`,
  functionName: "moveReport",
  starter: `function zerosToEnd(numbers) {
  // 1. Keep a "write" position: where the next non-zero number should go.
  // 2. Walk the array once; copy each non-zero number to the write position
  //    and move the write position on.
  // 3. Fill everything from the write position to the end with zeros.
  // This skips a zero that follows another zero, and splice makes it O(n²).
  for (let i = 0; i < numbers.length; i++) {
    if (numbers[i] === 0) {
      numbers.splice(i, 1);
      numbers.push(0);
    }
  }
  return numbers;
}

${DRIVER}`,
  visibleTests: [
    { args: [[0, 3, 0, 1, 2]], expected: { result: [3, 1, 2, 0, 0], sameArray: true } },
    { args: [[4, 0, 0, 5]], expected: { result: [4, 5, 0, 0], sameArray: true } },
    { args: [[7, 8]], expected: { result: [7, 8], sameArray: true } },
  ],
  hiddenTests: [
    { args: [[]], expected: { result: [], sameArray: true }, label: "an empty array" },
    { args: [[0, 0, 0]], expected: { result: [0, 0, 0], sameArray: true }, label: "only zeros" },
    { args: [[0, 0, 1]], expected: { result: [1, 0, 0], sameArray: true }, label: "zeros in a row at the start" },
    { args: [[-1, 0, 2, 0, -3]], expected: { result: [-1, 2, -3, 0, 0], sameArray: true }, label: "negative numbers stay in order" },
    { args: [[5, 0]], expected: { result: [5, 0], sameArray: true }, label: "already in place" },
    {
      args: [{ size: 200_000 }],
      expected: { result: fingerprint(moved(BIG)), sameArray: true },
      label: "200,000 numbers (too slow with splice in a loop)",
    },
  ],
  solution: `function zerosToEnd(numbers) {
  let write = 0;
  for (let read = 0; read < numbers.length; read++) {
    if (numbers[read] !== 0) {
      numbers[write] = numbers[read];
      write++;
    }
  }
  for (let i = write; i < numbers.length; i++) {
    numbers[i] = 0;
  }
  return numbers;
}

${DRIVER}`,
  explanation: `This is the **two pointers** pattern with a read pointer and a write pointer moving in the same direction:

- \`read\` visits every item once.
- \`write\` marks where the next non-zero number belongs. It never gets ahead of \`read\`, so copying \`numbers[read]\` to \`numbers[write]\` never overwrites a number that has not been read yet.

After the loop, every non-zero number sits in the first \`write\` slots, in its original order, and the rest of the array only needs zeros. Each item is touched at most twice: O(n) time, and only two counters of extra memory, O(1).

The starter shows two classic mistakes at once. Removing an item with \`splice\` shifts the next item into position \`i\`, and then \`i++\` skips it, so the second of two zeros in a row stays put. And \`splice\` itself moves every later item, which makes the loop O(n²): with 200,000 numbers that is billions of moves.`,
  alternative: {
    code: `function zerosToEnd(numbers) {
  let write = 0;
  for (let read = 0; read < numbers.length; read++) {
    if (numbers[read] !== 0) {
      [numbers[write], numbers[read]] = [numbers[read], numbers[write]];
      write++;
    }
  }
  return numbers;
}

${DRIVER}`,
    note: "Swap instead of copy: each non-zero number swaps with the slot at write, which always holds a zero (or the number itself). Zeros drift backwards as a side effect, so no second loop is needed.",
  },
});
