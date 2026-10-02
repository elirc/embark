import { defineChallenge } from "@/lib/content/define";

const REPLAY = `// The tests call replay. Leave it as it is.
function replay(start, actions) {
  let state = start;
  let untouched = true;
  for (const action of actions) {
    const before = JSON.stringify(state);
    const after = next(state, action);
    if (JSON.stringify(state) !== before) {
      untouched = false;
    }
    state = after;
  }
  return { state, untouched };
}
`;

const empty = { todos: [], nextId: 1 };
const two = {
  todos: [
    { id: 1, text: "Water plants", done: false },
    { id: 2, text: "Post letter", done: true },
  ],
  nextId: 3,
};

export default defineChallenge({
  id: "todo-reducer",
  track: "the-dom",
  title: "A to-do list reducer",
  difficulty: "hard",
  access: "pro",
  concepts: ["state", "rendering", "arrays", "objects", "spread"],
  statement: `A to-do app keeps everything it knows in one **state** object and redraws the page from it. Every change goes through one function, \`next(state, action)\`: it takes the current state and an **action** (an object that says what happened) and returns the new state. A function like this is called a **reducer**.

The state looks like this:

\`\`\`js
{
  todos: [{ id: 1, text: "Water plants", done: false }],
  nextId: 2,
}
\`\`\`

Write \`next\` so it handles four actions:

| Action | New state |
| --- | --- |
| \`{ type: "add", text }\` | a new to-do \`{ id: nextId, text, done: false }\` at the end, with \`text\` trimmed, and \`nextId\` one higher. If the trimmed text is empty, nothing changes. |
| \`{ type: "toggle", id }\` | the to-do with that \`id\` has \`done\` flipped |
| \`{ type: "remove", id }\` | the to-do with that \`id\` is gone |
| \`{ type: "clearDone" }\` | every to-do with \`done: true\` is gone |

An unknown \`type\`, or an \`id\` that is not in the list, changes nothing.

**Never change the state you were given.** Return a new object instead: build new arrays with \`map\`, \`filter\` or spread, and copy a to-do with \`{ ...todo, done: !todo.done }\`. Keeping the old state untouched is what lets an app offer undo, or compare old and new to decide what to redraw.

The starter includes \`replay(start, actions)\`, which applies the actions one by one and returns the final state and \`untouched\`: \`true\` only if no state that was passed to \`next\` was changed. The tests call \`replay\`. Leave it as it is.

\`\`\`js
replay({ todos: [], nextId: 1 }, [{ type: "add", text: " Buy bread " }]);
// { state: { todos: [{ id: 1, text: "Buy bread", done: false }], nextId: 2 }, untouched: true }
\`\`\``,
  functionName: "replay",
  starter: `function next(state, action) {
  if (action.type === "add") {
    // This changes the state it was given. Return a new state instead.
    state.todos.push({ id: state.nextId, text: action.text, done: false });
    state.nextId = state.nextId + 1;
    return state;
  }
  // Still to do: "toggle", "remove" and "clearDone".
  return state;
}

${REPLAY}`,
  visibleTests: [
    {
      args: [empty, [{ type: "add", text: " Buy bread " }]],
      expected: {
        state: { todos: [{ id: 1, text: "Buy bread", done: false }], nextId: 2 },
        untouched: true,
      },
    },
    {
      args: [two, [{ type: "toggle", id: 1 }]],
      expected: {
        state: {
          todos: [
            { id: 1, text: "Water plants", done: true },
            { id: 2, text: "Post letter", done: true },
          ],
          nextId: 3,
        },
        untouched: true,
      },
    },
    {
      args: [two, [{ type: "clearDone" }]],
      expected: {
        state: { todos: [{ id: 1, text: "Water plants", done: false }], nextId: 3 },
        untouched: true,
      },
    },
  ],
  hiddenTests: [
    {
      args: [two, [{ type: "remove", id: 2 }]],
      expected: {
        state: { todos: [{ id: 1, text: "Water plants", done: false }], nextId: 3 },
        untouched: true,
      },
      label: "remove one to-do",
    },
    {
      args: [
        empty,
        [
          { type: "add", text: "   " },
          { type: "add", text: "" },
        ],
      ],
      expected: { state: { todos: [], nextId: 1 }, untouched: true },
      label: "blank text adds nothing and keeps nextId",
    },
    {
      args: [
        two,
        [
          { type: "toggle", id: 99 },
          { type: "remove", id: 99 },
          { type: "rename", id: 1 },
        ],
      ],
      expected: { state: two, untouched: true },
      label: "an unknown id or type changes nothing",
    },
    {
      args: [
        empty,
        [
          { type: "add", text: "Sweep" },
          { type: "add", text: "Dust" },
          { type: "remove", id: 1 },
          { type: "add", text: "Mop" },
        ],
      ],
      expected: {
        state: {
          todos: [
            { id: 2, text: "Dust", done: false },
            { id: 3, text: "Mop", done: false },
          ],
          nextId: 4,
        },
        untouched: true,
      },
      label: "ids are never reused after a remove",
    },
    {
      args: [
        two,
        [
          { type: "toggle", id: 2 },
          { type: "toggle", id: 1 },
          { type: "add", text: "Call Ana" },
          { type: "toggle", id: 3 },
          { type: "toggle", id: 3 },
          { type: "clearDone" },
        ],
      ],
      expected: {
        state: {
          todos: [
            { id: 2, text: "Post letter", done: false },
            { id: 3, text: "Call Ana", done: false },
          ],
          nextId: 4,
        },
        untouched: true,
      },
      label: "a longer session",
    },
    {
      args: [two, [{ type: "clearDone" }, { type: "clearDone" }]],
      expected: {
        state: { todos: [{ id: 1, text: "Water plants", done: false }], nextId: 3 },
        untouched: true,
      },
      label: "clearing twice",
    },
  ],
  solution: `function next(state, action) {
  if (action.type === "add") {
    const text = action.text.trim();
    if (text === "") {
      return state;
    }
    return {
      ...state,
      todos: [...state.todos, { id: state.nextId, text, done: false }],
      nextId: state.nextId + 1,
    };
  }
  if (action.type === "toggle") {
    return {
      ...state,
      todos: state.todos.map((todo) =>
        todo.id === action.id ? { ...todo, done: !todo.done } : todo,
      ),
    };
  }
  if (action.type === "remove") {
    return { ...state, todos: state.todos.filter((todo) => todo.id !== action.id) };
  }
  if (action.type === "clearDone") {
    return { ...state, todos: state.todos.filter((todo) => !todo.done) };
  }
  return state;
}

${REPLAY}`,
  explanation: `Each branch returns a **new** object, built with spread: \`{ ...state, todos: ... }\` copies every property of the old state and then replaces \`todos\`. The old state and its arrays are never touched.

- **add** uses \`[...state.todos, newTodo]\`, a new array with one more item. \`push\` would change the old array, which is the starter's bug: \`replay\` reports \`untouched: false\`.
- **toggle** uses \`map\` to build a new array. The matching to-do is replaced by a changed **copy**, \`{ ...todo, done: !todo.done }\`; the others are reused as they are, which is safe because nobody changes them.
- **remove** and **clearDone** use \`filter\`, which always returns a new array.
- \`nextId\` only ever goes up, so a removed id is never handed out again. An id that came back could make the page update the wrong item.

In a page, the reducer sits next to one \`render(state)\` function: every click or submit becomes \`state = next(state, action); render(state);\`, so there is one place where the data changes and one place where the page is drawn.`,
  alternative: {
    code: `function next(state, action) {
  switch (action.type) {
    case "add": {
      const text = action.text.trim();
      if (text === "") {
        return state;
      }
      const todo = { id: state.nextId, text, done: false };
      return { todos: state.todos.concat([todo]), nextId: state.nextId + 1 };
    }
    case "toggle":
      return {
        ...state,
        todos: state.todos.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t)),
      };
    case "remove":
      return { ...state, todos: state.todos.filter((t) => t.id !== action.id) };
    case "clearDone":
      return { ...state, todos: state.todos.filter((t) => !t.done) };
    default:
      return state;
  }
}

${REPLAY}`,
    note: 'A switch on action.type is the most common way to write a reducer: each case returns, so no break is needed, and default covers unknown actions. concat also returns a new array, like spread. The curly brackets after case "add" give that case its own block for const text.',
  },
});
