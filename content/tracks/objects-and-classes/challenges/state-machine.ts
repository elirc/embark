import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// Leave everything below as it is.
// A door with a keypad. A transition is a target name, an object
// { target, guard, action }, or a list of such objects.
const DOOR = {
  initial: "closed",
  context: { attempts: 0, code: "1234" },
  states: {
    open: { on: { CLOSE: "closed" } },
    closed: {
      on: {
        OPEN: "open",
        LOCK: { target: "locked", action: (ctx) => ({ ...ctx, attempts: 0 }) },
      },
    },
    locked: {
      on: {
        UNLOCK: [
          { target: "closed", guard: (ctx, code) => code === ctx.code },
          {
            target: "locked",
            guard: (ctx) => ctx.attempts < 2,
            action: (ctx) => ({ ...ctx, attempts: ctx.attempts + 1 }),
          },
          { target: "jammed", action: (ctx) => ({ ...ctx, attempts: ctx.attempts + 1 }) },
        ],
      },
    },
    jammed: {
      on: {
        RESET: {
          target: "locked",
          guard: (ctx, key) => key === "master",
          action: (ctx) => ({ ...ctx, attempts: 0 }),
        },
      },
    },
  },
};

// The tests call runDoor. Each step is [event, payload], or a special step:
// ["unsubscribe"] stops the listener; ["tamper"] tries to change the context from outside.
function runDoor(steps) {
  const door = new Machine(DOOR);
  const heard = [];
  const unsubscribe = door.subscribe((state, context) => {
    heard.push(\`\${state}:\${context.attempts}\`);
  });
  const results = [];
  for (const [event, payload] of steps) {
    if (event === "unsubscribe") {
      unsubscribe();
    } else if (event === "tamper") {
      const context = door.context;
      context.attempts = 99;
      context.code = "0000";
      door.history.push("forged entry");
    } else {
      results.push(door.send(event, payload));
    }
  }
  return {
    results,
    state: door.state,
    attempts: door.context.attempts,
    history: door.history,
    heard,
    can: [door.can("OPEN"), door.can("UNLOCK", "1234")],
  };
}
`;

export default defineChallenge({
  id: "state-machine",
  track: "objects-and-classes",
  title: "A state machine class",
  difficulty: "hard",
  access: "pro",
  concepts: ["classes", "private-fields", "immutability", "strategy-object", "callbacks"],
  statement: `A **state machine** describes something that is always in exactly one **state** and moves between states only through allowed **events**. A door is \`closed\`, \`open\`, \`locked\` or \`jammed\`; \`OPEN\` works on a closed door but not on a locked one. Writing the rules down as data, instead of as \`if\` statements scattered around, makes them easy to read and hard to break.

Write the class \`Machine\`. \`new Machine(config)\` takes a config like the starter's \`DOOR\`: an \`initial\` state, a starting \`context\` (extra data, such as failed attempts) and, for each state, the events it accepts in \`on\`. A transition for an event is written in one of three ways:

- a state name: \`OPEN: "open"\`;
- an object \`{ target, guard, action }\`, where \`guard\` and \`action\` are optional;
- a list of such objects. The **first** one whose guard passes is used.

A \`guard(context, payload)\` returns \`true\` or \`false\`. An \`action(context, payload)\` returns a **new** context.

| Member | Does |
| --- | --- |
| \`send(event, payload)\` | picks the transition; if there is none, or no guard passes, changes nothing and returns \`false\`. Otherwise runs its action (if any), records \`"<from> -<EVENT>-> <to>"\` in the history, moves to the target, tells every listener, and returns the new state's name. Moving to the same state counts as a transition. |
| \`can(event, payload)\` | \`true\` when \`send\` would succeed, without changing anything |
| \`state\` | a getter for the current state's name |
| \`context\` | a getter that returns a **copy** of the context |
| \`history\` | a getter that returns a **copy** of the list of transitions |
| \`subscribe(listener)\` | calls \`listener(state, context)\` after every transition; returns a function that unsubscribes it |

Keep the state, context, history and listeners in private fields. Code outside must not be able to change them through what the getters return.

The starter includes \`runDoor(steps)\`. It sends events to a door, records what a listener heard, and can \`unsubscribe\` or \`tamper\` with the getters' results. The tests call \`runDoor\`. Leave it as it is.

\`\`\`js
runDoor([["LOCK"], ["UNLOCK", "1234"], ["OPEN"]]);
// { results: ["locked", "closed", "open"], state: "open", attempts: 0,
//   history: ["closed -LOCK-> locked", "locked -UNLOCK-> closed", "closed -OPEN-> open"],
//   heard: ["locked:0", "closed:0", "open:0"], can: [false, false] }
\`\`\``,
  functionName: "runDoor",
  starter: `class Machine {
  // 1. Private fields: the config, the state, the context (a copy of
  //    config.context), the history list and the listeners list.
  // 2. A private helper #pick(event, payload) that finds the transition for
  //    the current state: turn a string into { target }, an object into a
  //    list of one, and return the first option whose guard passes (or null).
  // 3. can uses #pick. send uses #pick, then: action, history, state, listeners.
  // 4. Getters that hand out copies; subscribe returns an unsubscribe function.
  constructor(config) {
    this.state = config.initial;
    this.config = config;
  }

  send(event) {
    const next = this.config.states[this.state].on[event];
    if (typeof next === "string") {
      this.state = next;
      return next;
    }
    return false;
  }
}

${DRIVER}`,
  visibleTests: [
    {
      args: [[["LOCK"], ["UNLOCK", "1234"], ["OPEN"]]],
      expected: {
        results: ["locked", "closed", "open"],
        state: "open",
        attempts: 0,
        history: ["closed -LOCK-> locked", "locked -UNLOCK-> closed", "closed -OPEN-> open"],
        heard: ["locked:0", "closed:0", "open:0"],
        can: [false, false],
      },
    },
    {
      args: [
        [["LOCK"], ["UNLOCK", "1111"], ["UNLOCK", "2222"], ["UNLOCK", "3333"], ["UNLOCK", "1234"]],
      ],
      expected: {
        results: ["locked", "locked", "locked", "jammed", false],
        state: "jammed",
        attempts: 3,
        history: [
          "closed -LOCK-> locked",
          "locked -UNLOCK-> locked",
          "locked -UNLOCK-> locked",
          "locked -UNLOCK-> jammed",
        ],
        heard: ["locked:0", "locked:1", "locked:2", "jammed:3"],
        can: [false, false],
      },
    },
  ],
  hiddenTests: [
    {
      args: [[["FLY"], ["CLOSE"]]],
      expected: {
        results: [false, false],
        state: "closed",
        attempts: 0,
        history: [],
        heard: [],
        can: [true, false],
      },
      label: "events the current state does not accept change nothing",
    },
    {
      args: [[["LOCK"]]],
      expected: {
        results: ["locked"],
        state: "locked",
        attempts: 0,
        history: ["closed -LOCK-> locked"],
        heard: ["locked:0"],
        can: [false, true],
      },
      label: "can checks guards without changing anything",
    },
    {
      args: [[["tamper"], ["LOCK"], ["UNLOCK", "1234"]]],
      expected: {
        results: ["locked", "closed"],
        state: "closed",
        attempts: 0,
        history: ["closed -LOCK-> locked", "locked -UNLOCK-> closed"],
        heard: ["locked:0", "closed:0"],
        can: [true, false],
      },
      label: "changing what the getters return does not change the machine",
    },
    {
      args: [[["OPEN"], ["unsubscribe"], ["CLOSE"], ["unsubscribe"]]],
      expected: {
        results: ["open", "closed"],
        state: "closed",
        attempts: 0,
        history: ["closed -OPEN-> open", "open -CLOSE-> closed"],
        heard: ["open:0"],
        can: [true, false],
      },
      label: "an unsubscribed listener hears nothing more, and unsubscribing twice is harmless",
    },
    {
      args: [
        [
          ["LOCK"],
          ["UNLOCK", "0"],
          ["UNLOCK", "0"],
          ["UNLOCK", "0"],
          ["RESET", "wrong key"],
          ["RESET", "master"],
          ["UNLOCK", "1234"],
        ],
      ],
      expected: {
        results: ["locked", "locked", "locked", "jammed", false, "locked", "closed"],
        state: "closed",
        attempts: 0,
        history: [
          "closed -LOCK-> locked",
          "locked -UNLOCK-> locked",
          "locked -UNLOCK-> locked",
          "locked -UNLOCK-> jammed",
          "jammed -RESET-> locked",
          "locked -UNLOCK-> closed",
        ],
        heard: ["locked:0", "locked:1", "locked:2", "jammed:3", "locked:0", "closed:0"],
        can: [true, false],
      },
      label: "a guard with a payload: only the master key resets a jammed door",
    },
    {
      args: [[["LOCK"], ["UNLOCK", "9"], ["UNLOCK", "1234"]]],
      expected: {
        results: ["locked", "locked", "closed"],
        state: "closed",
        attempts: 1,
        history: ["closed -LOCK-> locked", "locked -UNLOCK-> locked", "locked -UNLOCK-> closed"],
        heard: ["locked:0", "locked:1", "closed:1"],
        can: [true, false],
      },
      label: "a transition without an action keeps the context",
    },
  ],
  solution: `class Machine {
  #config;
  #state;
  #context;
  #history = [];
  #listeners = [];

  constructor(config) {
    this.#config = config;
    this.#state = config.initial;
    this.#context = { ...config.context };
  }

  get state() {
    return this.#state;
  }

  get context() {
    return { ...this.#context };
  }

  get history() {
    return [...this.#history];
  }

  #pick(event, payload) {
    const written = this.#config.states[this.#state].on[event];
    if (written === undefined) {
      return null;
    }
    let options;
    if (typeof written === "string") {
      options = [{ target: written }];
    } else if (Array.isArray(written)) {
      options = written;
    } else {
      options = [written];
    }
    for (const option of options) {
      if (option.guard === undefined || option.guard(this.#context, payload)) {
        return option;
      }
    }
    return null;
  }

  can(event, payload) {
    return this.#pick(event, payload) !== null;
  }

  send(event, payload) {
    const option = this.#pick(event, payload);
    if (option === null) {
      return false;
    }
    if (option.action !== undefined) {
      this.#context = option.action(this.#context, payload);
    }
    this.#history.push(\`\${this.#state} -\${event}-> \${option.target}\`);
    this.#state = option.target;
    for (const listener of [...this.#listeners]) {
      listener(this.#state, this.context);
    }
    return this.#state;
  }

  subscribe(listener) {
    this.#listeners.push(listener);
    return () => {
      this.#listeners = this.#listeners.filter((l) => l !== listener);
    };
  }
}

${DRIVER}`,
  explanation: `The machine never mentions doors. All the knowledge about doors is **data** in \`DOOR\`, and the guards and actions are small **strategy** functions the config hands in. The same class could run a traffic light or a checkout flow.

The heart is \`#pick\`. It turns the three ways of writing a transition into one shape, a list of options, and returns the first whose guard passes. Everything else builds on it:

- \`can\` is just "does \`#pick\` find something?", so it can never disagree with \`send\`.
- \`send\` follows a fixed order: pick, run the action, record the history, move, then notify. Listeners are told **last**, so they see the finished new state. Looping over a copy of the listeners list means a listener that unsubscribes while being called cannot make the loop skip another listener.

The \`UNLOCK\` list shows why order matters: the right code wins first; otherwise the attempt counts while fewer than 2 have failed; otherwise the door jams. Actions return a **new** context object (\`{ ...ctx, attempts: ... }\`), so the old context is never changed in place.

Privacy is more than \`#\` fields. A getter that returned \`this.#context\` itself would hand outsiders the real object, and the "tamper" step could change the code to \`0000\`. Returning copies from \`context\` and \`history\`, and copying \`config.context\` at the start, keeps every change going through \`send\`.`,
  alternative: {
    code: `class Machine {
  #states;
  #state;
  #context;
  #history = [];
  #listeners = new Set();

  constructor({ initial, context, states }) {
    this.#states = states;
    this.#state = initial;
    this.#context = Object.freeze({ ...context });
  }

  get state() {
    return this.#state;
  }

  get context() {
    return { ...this.#context };
  }

  get history() {
    return this.#history.slice();
  }

  static #options(written) {
    if (written === undefined) {
      return [];
    }
    return typeof written === "string" ? [{ target: written }] : [].concat(written);
  }

  #pick(event, payload) {
    const options = Machine.#options(this.#states[this.#state].on[event]);
    const found = options.find((o) => !o.guard || o.guard(this.#context, payload));
    return found === undefined ? null : found;
  }

  can(event, payload) {
    return this.#pick(event, payload) !== null;
  }

  send(event, payload) {
    const option = this.#pick(event, payload);
    if (option === null) {
      return false;
    }
    if (option.action) {
      this.#context = Object.freeze(option.action(this.#context, payload));
    }
    this.#history.push(\`\${this.#state} -\${event}-> \${option.target}\`);
    this.#state = option.target;
    new Set(this.#listeners).forEach((listener) => listener(this.#state, this.context));
    return this.#state;
  }

  subscribe(listener) {
    const entry = (state, context) => listener(state, context);
    this.#listeners.add(entry);
    return () => this.#listeners.delete(entry);
  }
}

${DRIVER}`,
    note: "A Set of listeners and a frozen context: freezing means an action that tried to change the context in place would fail loudly instead of quietly sharing state. A private static helper normalises the three ways of writing a transition, and [].concat turns an object or a list into a list.",
  },
});
