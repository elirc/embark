import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call runEmitter. Leave it as it is.
function runEmitter(steps) {
  const emitter = new Emitter();
  const heard = [];
  const listeners = {
    a: (...args) => heard.push(\`a:\${args.join(",")}\`),
    b: (...args) => heard.push(\`b:\${args.join(",")}\`),
    c: (...args) => heard.push(\`c:\${args.join(",")}\`),
  };
  const counts = [];
  for (const [action, event, ...rest] of steps) {
    if (action === "emit") {
      counts.push(emitter.emit(event, ...rest));
    } else {
      emitter[action](event, listeners[rest[0]]);
    }
  }
  return { heard, counts };
}
`;

export default defineChallenge({
  id: "event-emitter",
  track: "objects-and-classes",
  title: "An event emitter class",
  difficulty: "hard",
  access: "pro",
  concepts: ["classes", "callbacks", "maps", "private-fields", "references"],
  statement: `An **event emitter** lets one part of a program announce "this happened" and lets any number of other parts listen, without either side knowing about the other. The DOM's \`addEventListener\` works this way.

Finish the \`Emitter\` class:

- \`on(event, listener)\` adds \`listener\` (a function) to the end of that event's list. Adding the same function twice means it is called twice.
- \`once(event, listener)\` is like \`on\`, but the listener is removed the first time it is called.
- \`off(event, listener)\` removes **every** registration of \`listener\` for that event, whether it was added with \`on\` or \`once\`. Removing something that is not there does nothing.
- \`emit(event, ...args)\` calls the listeners registered for \`event\` **at the moment \`emit\` starts**, in the order they were added, each with \`args\`. It returns how many listeners it called. An event nobody listens to returns \`0\`.

\`\`\`js
const emitter = new Emitter();
const log = (...args) => console.log("saved", ...args);
emitter.once("save", log);
emitter.emit("save", "notes.txt"); // saved notes.txt, returns 1
emitter.emit("save", "notes.txt"); // nothing, returns 0
\`\`\`

The starter includes \`runEmitter(steps)\`. It makes one emitter and three listeners, \`a\`, \`b\` and \`c\`, that each record \`"<name>:<arguments joined by commas>"\` in \`heard\`. It runs the steps in order: \`["on", "save", "a"]\`, \`["once", "save", "b"]\`, \`["off", "save", "a"]\`, or \`["emit", "save", 1, 2]\` (the event, then the arguments). It returns \`heard\` and \`counts\`, the value of each \`emit\`. The tests call \`runEmitter\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`runEmitter([["on", "save", "a"], ["on", "save", "b"], ["emit", "save", 1]])\` | \`{ heard: ["a:1", "b:1"], counts: [2] }\` |
| \`runEmitter([["once", "tick", "a"], ["emit", "tick", 1], ["emit", "tick", 2]])\` | \`{ heard: ["a:1"], counts: [1, 0] }\` |

A listener that removes itself while \`emit\` is looping over the list must not cause the next listener to be skipped.`,
  functionName: "runEmitter",
  starter: `class Emitter {
  constructor() {
    this.listeners = {};
  }

  on(event, listener) {
    if (this.listeners[event] === undefined) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(listener);
  }

  emit(event, ...args) {
    const list = this.listeners[event] || [];
    for (const listener of list) {
      listener(...args);
    }
    return list.length;
  }

  // Add once(event, listener) and off(event, listener).
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          ["on", "save", "a"],
          ["on", "save", "b"],
          ["emit", "save", 1],
        ],
      ],
      expected: { heard: ["a:1", "b:1"], counts: [2] },
    },
    {
      args: [
        [
          ["once", "tick", "a"],
          ["emit", "tick", 1],
          ["emit", "tick", 2],
        ],
      ],
      expected: { heard: ["a:1"], counts: [1, 0] },
    },
    {
      args: [
        [
          ["on", "ping", "a"],
          ["off", "ping", "a"],
          ["emit", "ping"],
        ],
      ],
      expected: { heard: [], counts: [0] },
    },
  ],
  hiddenTests: [
    {
      args: [[["emit", "nothing", 1]]],
      expected: { heard: [], counts: [0] },
      label: "an event nobody listens to",
    },
    {
      args: [
        [
          ["on", "t", "a"],
          ["once", "t", "b"],
          ["on", "t", "c"],
          ["emit", "t", "x"],
          ["emit", "t", "y"],
        ],
      ],
      expected: { heard: ["a:x", "b:x", "c:x", "a:y", "c:y"], counts: [3, 2] },
      label: "a once listener in the middle of the list",
    },
    {
      args: [
        [
          ["once", "t", "a"],
          ["off", "t", "a"],
          ["emit", "t"],
        ],
      ],
      expected: { heard: [], counts: [0] },
      label: "off removes a once listener",
    },
    {
      args: [
        [
          ["on", "x", "a"],
          ["on", "y", "b"],
          ["emit", "y", 7],
        ],
      ],
      expected: { heard: ["b:7"], counts: [1] },
      label: "events have separate lists",
    },
    {
      args: [
        [
          ["on", "t", "a"],
          ["on", "t", "b"],
          ["off", "t", "a"],
          ["emit", "t", 1, 2],
        ],
      ],
      expected: { heard: ["b:1,2"], counts: [1] },
      label: "off removes only that listener",
    },
    {
      args: [
        [
          ["on", "t", "a"],
          ["on", "t", "a"],
          ["emit", "t"],
          ["off", "t", "a"],
          ["off", "t", "c"],
          ["emit", "t"],
        ],
      ],
      expected: { heard: ["a:", "a:"], counts: [2, 0] },
      label: "the same listener added twice",
    },
  ],
  solution: `class Emitter {
  #lists = new Map();

  #add(event, listener, once) {
    if (!this.#lists.has(event)) {
      this.#lists.set(event, []);
    }
    this.#lists.get(event).push({ listener, once });
  }

  on(event, listener) {
    this.#add(event, listener, false);
  }

  once(event, listener) {
    this.#add(event, listener, true);
  }

  off(event, listener) {
    if (!this.#lists.has(event)) {
      return;
    }
    const kept = this.#lists.get(event).filter((entry) => entry.listener !== listener);
    this.#lists.set(event, kept);
  }

  emit(event, ...args) {
    if (!this.#lists.has(event)) {
      return 0;
    }
    const entries = [...this.#lists.get(event)];
    for (const entry of entries) {
      if (entry.once) {
        const rest = this.#lists.get(event).filter((other) => other !== entry);
        this.#lists.set(event, rest);
      }
      entry.listener(...args);
    }
    return entries.length;
  }
}
${DRIVER}`,
  explanation: `**Remember how each listener was added.** Every registration is stored as \`{ listener, once }\`, not as a bare function. Then \`off\` can compare \`entry.listener\` with the function it was given, which works for \`once\` listeners too. Wrapping a \`once\` listener in a new function would hide the original, and \`off\` could never find it.

**Copy before you loop.** \`emit\` works on \`[...list]\`, a copy taken when it starts. Removing items from an array while a \`for...of\` loop walks over it shifts the later items down one place, so the loop skips the one after each removal. That is the "once listener in the middle" test: without the copy, \`c\` would never hear \`"x"\`. The copy also means a listener added during an emit waits for the next one.

**A \`once\` entry removes only itself.** It is filtered out by comparing entries with \`!==\`, which compares references, so the same function registered separately with \`on\` stays put.

**\`off\` builds a new list** with \`filter\`, dropping every entry for that function. Because \`emit\` loops over its own copy, replacing the list mid-emit is safe.

**A \`Map\` of event names** keeps the lists. A plain object would also work, but a \`Map\` has no inherited keys, so an event called \`"toString"\` cannot clash with \`Object.prototype\`. Keeping the Map in a private field means only the emitter's methods can change who is listening.`,
  alternative: {
    code: `class Emitter {
  #lists = {};

  on(event, listener) {
    this.#lists[event] = [...this.#list(event), { listener, once: false }];
  }

  once(event, listener) {
    this.#lists[event] = [...this.#list(event), { listener, once: true }];
  }

  off(event, listener) {
    this.#lists[event] = this.#list(event).filter((entry) => entry.listener !== listener);
  }

  emit(event, ...args) {
    const entries = this.#list(event);
    this.#lists[event] = entries.filter((entry) => !entry.once);
    for (const entry of entries) {
      entry.listener(...args);
    }
    return entries.length;
  }

  #list(event) {
    return Object.hasOwn(this.#lists, event) ? this.#lists[event] : [];
  }
}
${DRIVER}`,
    note: "Here the lists are never changed in place: on, off and emit each store a new array. emit keeps a reference to the old array, which nothing will ever change, so the loop is safe without a separate copy. It drops every once entry before calling anyone. `Object.hasOwn` guards against inherited names, since a plain object is used.",
  },
});
