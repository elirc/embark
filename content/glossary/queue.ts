import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "queue",
  title: "Queue (data structure)",
  commonWord: true,
  definition:
    "A collection that gives back the oldest item first: first in, first out (FIFO). With an array, `push` adds at the back; taking from the front with `shift` is O(n) because every other item moves, so fast queues keep a head index (or use linked nodes) to make both ends O(1). Queues handle jobs in arrival order and drive breadth-first search.",
  example: {
    files: {
      "main.js":
        'const items = [];\nlet head = 0;\nitems.push("ana", "ben", "cy");\nconsole.log(items[head]); // the front\nhead++;\nconsole.log(items[head], "is next;", items.length - head, "waiting");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `pop` to take from a queue, which hands out the newest item instead of the oldest.",
    "Emptying a long queue with `shift` in a loop, which is O(n²) in total.",
  ],
  lessons: ["algorithms/stacks-and-queues"],
});
