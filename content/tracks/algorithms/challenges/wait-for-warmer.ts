import { defineChallenge } from "@/lib/content/define";

/** 200,000 days of steadily falling temperatures, then one warm day at the end. */
function coolingYear(): number[] {
  const temps: number[] = [];
  for (let i = 0; i < 200_000; i += 1) {
    temps.push(250_000 - i);
  }
  temps.push(300_000);
  return temps;
}

function answer(temps: number[]): number[] {
  const waits = new Array<number>(temps.length).fill(0);
  const stack: number[] = [];
  temps.forEach((t, day) => {
    while (stack.length > 0 && temps[stack[stack.length - 1]!]! < t) {
      const earlier = stack.pop()!;
      waits[earlier] = day - earlier;
    }
    stack.push(day);
  });
  return waits;
}

const COOLING = coolingYear();

/** The same fingerprint the driver computes for a big result. */
function fingerprint(list: number[]) {
  let checksum = 0;
  for (const n of list) checksum = (checksum * 31 + n) % 1_000_003;
  return { length: list.length, first: list[0], last: list[list.length - 1], checksum };
}

const DRIVER = `// The tests call warmerReport. Leave everything below as it is.
// spec is a list of temperatures, or { fallingDays }: that many days of steadily
// falling temperatures and then one warm day, built here. For that big list the
// report shows a short fingerprint of your result (length, first, last, checksum).
function fingerprint(list) {
  let checksum = 0;
  for (const n of list) {
    checksum = (checksum * 31 + n) % 1000003;
  }
  return { length: list.length, first: list[0], last: list[list.length - 1], checksum };
}

function warmerReport(spec) {
  if (Array.isArray(spec)) {
    return daysUntilWarmer(spec);
  }
  const temps = [];
  for (let i = 0; i < spec.fallingDays; i++) {
    temps.push(250000 - i);
  }
  temps.push(300000);
  return fingerprint(daysUntilWarmer(temps));
}
`;

export default defineChallenge({
  id: "wait-for-warmer",
  track: "algorithms",
  title: "How long until it is warmer?",
  difficulty: "medium",
  access: "pro",
  concepts: ["stack", "array", "time-complexity", "brute-force"],
  statement: `A weather app shows, for each day, how many days you must wait for a **warmer** day. Write \`daysUntilWarmer(temps)\` that returns an array of the same length: for each day, the number of days until the next day with a strictly higher temperature, or \`0\` if no later day is warmer.

| Call | Returns |
| --- | --- |
| \`warmerReport([13, 12, 15, 11, 9, 12, 16])\` | \`[2, 1, 4, 2, 1, 1, 0]\` |
| \`warmerReport([20, 20, 21])\` | \`[2, 1, 0]\` |
| \`warmerReport([5, 4, 3])\` | \`[0, 0, 0]\` |

The starter includes \`warmerReport(spec)\`, which passes a list to your function, or builds a big one for the largest test. The tests call \`warmerReport\`. Leave it as it is.

Constraints: up to 200,001 days. Looking ahead from every day until a warmer one is found is O(n²) when temperatures keep falling: the largest hidden test has 200,000 falling days, about 20 billion steps. Aim for **O(n)**.

The idea: keep a **stack** of the days that are still waiting for a warmer day. Their temperatures never rise from the bottom of the stack to the top. When a new day is warmer than the day on top, that day's wait is over.`,
  functionName: "warmerReport",
  starter: `function daysUntilWarmer(temps) {
  // 1. Fill an answer array with 0s.
  // 2. Keep a stack of day numbers still waiting for a warmer day.
  // 3. For each day: while the stack is not empty and the day on top was
  //    colder than today, pop it and record today minus that day.
  // 4. Then push today.
  // This looks ahead from every day: O(n²) when it keeps getting colder.
  const waits = [];
  for (let day = 0; day < temps.length; day++) {
    let wait = 0;
    for (let later = day + 1; later < temps.length; later++) {
      if (temps[later] > temps[day]) {
        wait = later - day;
        break;
      }
    }
    waits.push(wait);
  }
  return waits;
}

${DRIVER}`,
  visibleTests: [
    { args: [[13, 12, 15, 11, 9, 12, 16]], expected: [2, 1, 4, 2, 1, 1, 0] },
    { args: [[20, 20, 21]], expected: [2, 1, 0] },
    { args: [[5, 4, 3]], expected: [0, 0, 0] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "no days" },
    { args: [[7]], expected: [0], label: "a single day" },
    { args: [[1, 2, 3, 4]], expected: [1, 1, 1, 0], label: "warmer every day" },
    { args: [[-5, -10, -3]], expected: [2, 1, 0], label: "below zero" },
    { args: [[10, 9, 10, 11]], expected: [3, 1, 1, 0], label: "an equal day is not warmer" },
    { args: [{ fallingDays: 200_000 }], expected: fingerprint(answer(COOLING)), label: "200,000 falling days, then a warm one (too slow at O(n²))" },
  ],
  solution: `function daysUntilWarmer(temps) {
  const waits = new Array(temps.length).fill(0);
  const waiting = []; // day numbers, oldest at the bottom
  for (let day = 0; day < temps.length; day++) {
    while (waiting.length > 0 && temps[waiting[waiting.length - 1]] < temps[day]) {
      const earlier = waiting.pop();
      waits[earlier] = day - earlier;
    }
    waiting.push(day);
  }
  return waits;
}

${DRIVER}`,
  explanation: `The stack holds the days still waiting for a warmer day. Its temperatures never rise from bottom to top, because a warmer day always clears every colder day above it before it is pushed. That ordering is why the method is called a **monotonic stack**.

When today arrives:

1. While the day on top of the stack was colder than today, today is its answer: pop it and record the gap.
2. Push today, which now waits for its own warmer day.

Days left on the stack at the end never found a warmer day, so their answer stays \`0\`.

The inner \`while\` loop looks expensive, but every day is pushed once and popped at most once, so across the whole run the work is at most 2n steps: **O(n)** time and O(n) memory for the stack.

Compare the starter: for falling temperatures, each day looks at every later day before giving up. With 200,000 days that is about 20 billion comparisons, and the warm day at the very end makes sure nobody gets lucky. \`<\` (strictly colder) is what makes an equal day not count as warmer.`,
  alternative: {
    code: `function daysUntilWarmer(temps) {
  const waits = new Array(temps.length).fill(0);
  for (let day = temps.length - 2; day >= 0; day--) {
    let next = day + 1;
    while (next < temps.length && temps[next] <= temps[day]) {
      next = waits[next] === 0 ? temps.length : next + waits[next];
    }
    waits[day] = next < temps.length ? next - day : 0;
  }
  return waits;
}

${DRIVER}`,
    note: "Work backwards and jump: to find a warmer day than today, start at tomorrow and follow each day's own answer to skip over days that cannot be warmer. A day with answer 0 has nothing warmer after it, so the search ends there. Each jump skips work already done, which keeps this O(n) overall.",
  },
});
