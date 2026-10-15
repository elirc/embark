import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call runQueue. Leave it as it is.
function runQueue(operations) {
  const queue = new TwoStackQueue();
  const results = [];
  for (const [name, value] of operations) {
    if (name === "enqueue") {
      queue.enqueue(value);
    } else {
      results.push(queue[name]());
    }
  }
  return results;
}
`;

export default defineChallenge({
  id: "two-stack-queue",
  track: "algorithms",
  title: "A queue made of two stacks",
  difficulty: "medium",
  access: "pro",
  concepts: ["queues", "stacks", "classes", "amortized-time"],
  statement: `A [queue](/reference/queue) serves items in the order they arrived: first in, first out, like people at a ticket desk. A [stack](/reference/stack) gives back the most recent item first: last in, first out. An array is a fast stack, because \`push\` and \`pop\` work at its end. Taking items off the **front** with \`shift\` is slow on large arrays, since every other item has to move up one place.

Finish the class \`TwoStackQueue\`, which builds a fast queue from two arrays used only as stacks (only \`push\`, \`pop\`, \`length\` and reading the last item):

| Method | Does |
| --- | --- |
| \`enqueue(value)\` | adds \`value\` at the back |
| \`dequeue()\` | removes and returns the front value, or \`null\` if the queue is empty |
| \`peek()\` | returns the front value without removing it, or \`null\` if empty |
| \`size()\` | returns how many values are waiting |

The starter includes \`runQueue(operations)\`: it makes a new queue, runs each operation, and returns the results of every \`dequeue\`, \`peek\` and \`size\` call, in order (\`enqueue\` gives no result). The tests call \`runQueue\`. Leave it as it is.

\`\`\`js
runQueue([["enqueue", "a"], ["enqueue", "b"], ["dequeue"], ["peek"], ["size"]]);
// ["a", "b", 1]
\`\`\`

Values can be anything, including \`0\`, \`""\` and \`false\`. Constraints: up to 100,000 operations.`,
  functionName: "runQueue",
  starter: `class TwoStackQueue {
  constructor() {
    this.inbox = [];
    this.outbox = [];
  }

  enqueue(value) {
    this.inbox.push(value);
  }

  moveAll() {
    while (this.inbox.length > 0) {
      this.outbox.push(this.inbox.pop());
    }
  }

  dequeue() {
    this.moveAll();
    return this.outbox.length > 0 ? this.outbox.pop() : null;
  }

  peek() {
    this.moveAll();
    return this.outbox.length > 0 ? this.outbox[this.outbox.length - 1] : null;
  }

  size() {
    return this.inbox.length + this.outbox.length;
  }
}
${DRIVER}`,
  visibleTests: [
    {
      args: [[["enqueue", "a"], ["enqueue", "b"], ["dequeue"], ["peek"], ["size"]]],
      expected: ["a", "b", 1],
    },
    {
      args: [
        [
          ["enqueue", 1],
          ["enqueue", 2],
          ["dequeue"],
          ["enqueue", 3],
          ["dequeue"],
          ["dequeue"],
          ["dequeue"],
        ],
      ],
      expected: [1, 2, 3, null],
    },
  ],
  hiddenTests: [
    {
      args: [[["dequeue"], ["peek"], ["size"]]],
      expected: [null, null, 0],
      label: "an empty queue",
    },
    {
      args: [[["enqueue", 0], ["enqueue", ""], ["peek"], ["dequeue"], ["dequeue"], ["size"]]],
      expected: [0, 0, "", 0],
      label: "values that are falsy",
    },
    {
      args: [[["enqueue", "x"], ["peek"], ["peek"], ["size"], ["dequeue"], ["size"]]],
      expected: ["x", "x", 1, "x", 0],
      label: "peek does not remove anything",
    },
    {
      args: [
        [
          ["enqueue", 1],
          ["enqueue", 2],
          ["enqueue", 3],
          ["dequeue"],
          ["enqueue", 4],
          ["peek"],
          ["dequeue"],
          ["enqueue", 5],
          ["dequeue"],
          ["dequeue"],
          ["size"],
          ["dequeue"],
          ["dequeue"],
        ],
      ],
      expected: [1, 2, 2, 3, 4, 1, 5, null],
      label: "arrivals mixed with departures",
    },
  ],
  solution: `class TwoStackQueue {
  constructor() {
    this.inbox = [];
    this.outbox = [];
  }

  enqueue(value) {
    this.inbox.push(value);
  }

  refill() {
    if (this.outbox.length === 0) {
      while (this.inbox.length > 0) {
        this.outbox.push(this.inbox.pop());
      }
    }
  }

  dequeue() {
    this.refill();
    return this.outbox.length > 0 ? this.outbox.pop() : null;
  }

  peek() {
    this.refill();
    return this.outbox.length > 0 ? this.outbox[this.outbox.length - 1] : null;
  }

  size() {
    return this.inbox.length + this.outbox.length;
  }
}
${DRIVER}`,
  explanation: `New values go onto \`inbox\`. Pouring \`inbox\` into \`outbox\` (pop from one, push onto the other) reverses the order, so the **oldest** value ends up on top of \`outbox\`, ready to be popped first.

The starter poured on **every** \`dequeue\` and \`peek\`, even when \`outbox\` still held older values. After \`1\` and \`2\` arrive and \`1\` leaves, \`outbox\` holds \`2\`. When \`3\` arrives and the starter pours again, \`3\` lands **on top of** \`2\` and leaves first: the order is broken.

The fix is one condition: pour only when \`outbox\` is **empty**. Then every value in \`outbox\` is older than every value in \`inbox\`, and the top of \`outbox\` is always the front of the queue.

**Complexity:** one \`dequeue\` can take a while when it pours many values, but each value is pushed and popped at most twice in its whole life (once per stack). Spread over all operations that is O(1) per operation: this is called **amortized** O(1) time. Memory is O(n) for n waiting values. \`shift\`, by comparison, can cost O(n) on every call.`,
  alternative: {
    code: `class TwoStackQueue {
  constructor() {
    this.items = [];
    this.head = 0;
  }

  enqueue(value) {
    this.items.push(value);
  }

  dequeue() {
    if (this.head === this.items.length) {
      return null;
    }
    const value = this.items[this.head];
    this.head += 1;
    if (this.head > 1000 && this.head * 2 > this.items.length) {
      this.items = this.items.slice(this.head);
      this.head = 0;
    }
    return value;
  }

  peek() {
    return this.head < this.items.length ? this.items[this.head] : null;
  }

  size() {
    return this.items.length - this.head;
  }
}
${DRIVER}`,
    note: "Not two stacks, but the other common fast queue: one array and a head index that moves forward instead of shifting. When more than half of the array is used up, slice drops the served part so memory does not grow forever. Also amortized O(1) per operation.",
  },
});
