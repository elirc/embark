import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call runCache. Leave it as it is.
function runCache(capacity, operations) {
  const cache = new LruCache(capacity);
  const results = [];
  for (const [name, key, value] of operations) {
    if (name === "put") {
      cache.put(key, value);
    } else if (name === "get") {
      results.push(cache.get(key));
    } else {
      results.push(cache.keys());
    }
  }
  return results;
}
`;

export default defineChallenge({
  id: "lru-cache",
  track: "algorithms",
  title: "A cache that forgets the oldest",
  difficulty: "hard",
  access: "pro",
  concepts: ["hash-maps", "map-collection", "classes", "linked-lists", "caching"],
  statement: `A **cache** keeps recent answers so a program does not have to work them out again. It has room for only \`capacity\` entries, so when it is full and a new entry arrives, one entry must go. A **least recently used** (LRU) cache removes the entry that was used longest ago.

Finish the class \`LruCache\`:

| Method | Does |
| --- | --- |
| \`new LruCache(capacity)\` | an empty cache with room for \`capacity\` entries (at least 1) |
| \`get(key)\` | returns the value stored for \`key\`, or \`null\` if there is none. Reading an entry counts as **using** it. |
| \`put(key, value)\` | stores \`value\` for \`key\` (replacing any old value) and counts as using it. If that makes the cache hold more than \`capacity\` entries, remove the least recently used one. |
| \`keys()\` | returns an array of the keys, from least recently used to most recently used |

Both \`get\` and \`put\` should take the same short time however many entries the cache holds: no loops over the entries.

The starter includes \`runCache(capacity, operations)\`. It runs \`["put", key, value]\`, \`["get", key]\` and \`["keys"]\` operations on a new cache and returns the results of every \`get\` and \`keys\`, in order. The tests call \`runCache\`. Leave it as it is.

\`\`\`js
runCache(2, [
  ["put", "a", 1],
  ["put", "b", 2],
  ["get", "a"],    // 1, and "a" is now the most recently used
  ["put", "c", 3], // the cache is over capacity: "b" goes
  ["get", "b"],    // null
  ["keys"],        // ["a", "c"]
]);
// [1, null, ["a", "c"]]
\`\`\`

Values can be anything, including \`0\` and \`false\`. Constraints: up to 100,000 operations.`,
  functionName: "runCache",
  starter: `class LruCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.entries = new Map();
  }

  get(key) {
    return this.entries.has(key) ? this.entries.get(key) : null;
  }

  put(key, value) {
    this.entries.set(key, value);
    if (this.entries.size > this.capacity) {
      const oldest = this.entries.keys().next().value;
      this.entries.delete(oldest);
    }
  }

  keys() {
    return [...this.entries.keys()];
  }
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        2,
        [["put", "a", 1], ["put", "b", 2], ["get", "a"], ["put", "c", 3], ["get", "b"], ["keys"]],
      ],
      expected: [1, null, ["a", "c"]],
    },
    {
      args: [
        2,
        [
          ["put", "x", 1],
          ["put", "y", 2],
          ["put", "x", 10],
          ["put", "z", 3],
          ["get", "x"],
          ["get", "y"],
          ["keys"],
        ],
      ],
      expected: [10, null, ["z", "x"]],
    },
  ],
  hiddenTests: [
    {
      args: [
        1,
        [
          ["put", "a", 1],
          ["put", "b", 2],
          ["get", "a"],
          ["get", "b"],
        ],
      ],
      expected: [null, 2],
      label: "room for one entry",
    },
    {
      args: [2, [["get", "a"], ["keys"]]],
      expected: [null, []],
      label: "an empty cache",
    },
    {
      args: [
        2,
        [
          ["put", "zero", 0],
          ["put", "no", false],
          ["get", "zero"],
          ["get", "no"],
          ["get", "none"],
        ],
      ],
      expected: [0, false, null],
      label: "values that are falsy",
    },
    {
      args: [
        2,
        [["put", "a", 1], ["put", "b", 2], ["put", "a", 5], ["keys"], ["get", "b"], ["keys"]],
      ],
      expected: [["b", "a"], 2, ["a", "b"]],
      label: "updating a key keeps every entry",
    },
    {
      args: [
        3,
        [
          ["put", "a", 1],
          ["put", "b", 2],
          ["put", "c", 3],
          ["get", "a"],
          ["put", "d", 4],
          ["get", "b"],
          ["get", "c"],
          ["put", "e", 5],
          ["keys"],
          ["get", "a"],
          ["get", "d"],
          ["keys"],
        ],
      ],
      expected: [1, null, 3, ["d", "c", "e"], null, 4, ["c", "e", "d"]],
      label: "a longer run with three entries",
    },
  ],
  solution: `class LruCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.entries = new Map();
  }

  get(key) {
    if (!this.entries.has(key)) {
      return null;
    }
    const value = this.entries.get(key);
    this.entries.delete(key);
    this.entries.set(key, value);
    return value;
  }

  put(key, value) {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.capacity) {
      const oldest = this.entries.keys().next().value;
      this.entries.delete(oldest);
    }
  }

  keys() {
    return [...this.entries.keys()];
  }
}
${DRIVER}`,
  explanation: `A JavaScript [Map](/reference/map-collection) remembers the order in which keys were **first added**, and \`keys()\` walks them in that order. So if every use moves its key to the **end**, the first key is always the least recently used one, and removing it is one step: \`this.entries.keys().next().value\` reads the first key without looping.

The starter used the Map's order but never moved anything:

- \`get\` read the value but left the key where it was, so a key that was just read could still be evicted first;
- \`put\` on a key that already exists **keeps its old place** in a Map (\`set\` on an existing key only changes the value), so an update did not count as a use.

Deleting the key and setting it again moves it to the end. \`get\` does this after checking with \`has\`, because the stored value itself might be \`0\`, \`false\` or \`null\`, and \`put\` simply deletes first (deleting a missing key does nothing).

**Complexity:** \`has\`, \`get\`, \`set\`, \`delete\` and reading the first key are all O(1), so \`get\` and \`put\` are O(1). \`keys()\` is O(capacity), and memory is O(capacity).`,
  alternative: {
    code: `class LruCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.nodes = new Map();
    this.head = { key: null, prev: null, next: null };
    this.tail = { key: null, prev: this.head, next: null };
    this.head.next = this.tail;
  }

  unlink(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }

  append(node) {
    node.prev = this.tail.prev;
    node.next = this.tail;
    this.tail.prev.next = node;
    this.tail.prev = node;
  }

  get(key) {
    const node = this.nodes.get(key);
    if (node === undefined) {
      return null;
    }
    this.unlink(node);
    this.append(node);
    return node.value;
  }

  put(key, value) {
    const old = this.nodes.get(key);
    if (old !== undefined) {
      this.unlink(old);
    }
    const node = { key, value, prev: null, next: null };
    this.nodes.set(key, node);
    this.append(node);
    if (this.nodes.size > this.capacity) {
      const oldest = this.head.next;
      this.unlink(oldest);
      this.nodes.delete(oldest.key);
    }
  }

  keys() {
    const keys = [];
    for (let node = this.head.next; node !== this.tail; node = node.next) {
      keys.push(node.key);
    }
    return keys;
  }
}
${DRIVER}`,
    note: "The classic design for languages whose maps have no order: a doubly linked list keeps the use order (oldest after head, newest before tail), and a Map from key to list node finds any entry in one step. Unlinking and appending a node only changes a few prev and next links, so get and put stay O(1). The two empty marker nodes, head and tail, mean the list is never empty, so there are no special cases.",
  },
});
