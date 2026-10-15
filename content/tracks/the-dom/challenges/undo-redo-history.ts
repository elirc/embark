import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "undo-redo-history",
  track: "the-dom",
  title: "Undo and redo",
  difficulty: "hard",
  access: "pro",
  concepts: ["state", "arrays", "objects", "string-methods", "conditionals"],
  statement: `A note editor keeps its text as state and supports undo and redo. Write \`editor(actions)\` so it applies a list of actions, starting from empty text, and returns the final text.

| Action | What it does |
| --- | --- |
| \`"type:<text>"\` | adds the text after \`type:\` to the end |
| \`"delete:<n>"\` | removes the last \`n\` characters (all of them, if there are fewer) |
| \`"undo"\` | goes back to the text before the latest edit that has not been undone |
| \`"redo"\` | applies again the edit that was undone most recently |

- Each \`type\` and \`delete\` is one edit, and undo steps back one edit at a time.
- A new \`type\` or \`delete\` after an undo **clears** everything that could be redone, as in every editor.
- \`undo\` with nothing to undo, and \`redo\` with nothing to redo, change nothing.
- Typed text can contain anything, including \`:\`.

| Call | Returns |
| --- | --- |
| \`editor(["type:Hi", "type: there"])\` | \`"Hi there"\` |
| \`editor(["type:cat", "delete:1", "undo"])\` | \`"cat"\` |
| \`editor(["type:a", "type:b", "undo", "undo", "redo"])\` | \`"a"\` |

Keeping a list of earlier texts (and one of undone texts) is simpler than trying to reverse each edit.`,
  functionName: "editor",
  starter: `function editor(actions) {
  let text = "";
  // 1. Keep a list of earlier texts for undo, and one for redo.
  // 2. Before an edit, remember the current text and clear the redo list.
  // 3. Undo and redo move the current text between the two lists.
  for (const action of actions) {
    if (action.startsWith("type:")) {
      text += action.slice(5);
    }
  }
  return text;
}
`,
  visibleTests: [
    { args: [["type:Hi", "type: there"]], expected: "Hi there" },
    { args: [["type:cat", "delete:1", "undo"]], expected: "cat" },
    { args: [["type:a", "type:b", "undo", "undo", "redo"]], expected: "a" },
  ],
  hiddenTests: [
    { args: [[]], expected: "", label: "no actions" },
    { args: [["undo"]], expected: "", label: "undo with nothing to undo" },
    { args: [["type:x", "redo"]], expected: "x", label: "redo with nothing to redo" },
    {
      args: [["type:ab", "undo", "type:c", "redo"]],
      expected: "c",
      label: "a new edit after undo clears redo",
    },
    { args: [["type:abc", "delete:10"]], expected: "", label: "deleting more than there is" },
    { args: [["type:a:b", "type:: c"]], expected: "a:b: c", label: "colons in typed text" },
    {
      args: [["type:one", "type:two", "undo", "undo", "undo", "redo", "redo", "redo"]],
      expected: "onetwo",
      label: "extra undos and redos are ignored",
    },
    {
      args: [["type:hello", "delete:2", "delete:1", "undo", "undo", "redo"]],
      expected: "hel",
      label: "undo and redo across deletes",
    },
  ],
  solution: `function editor(actions) {
  let text = "";
  const past = [];
  let future = [];
  for (const action of actions) {
    if (action === "undo") {
      if (past.length > 0) {
        future.push(text);
        text = past.pop();
      }
    } else if (action === "redo") {
      if (future.length > 0) {
        past.push(text);
        text = future.pop();
      }
    } else {
      past.push(text);
      future = [];
      const colon = action.indexOf(":");
      const kind = action.slice(0, colon);
      const detail = action.slice(colon + 1);
      if (kind === "type") {
        text = text + detail;
      } else {
        const keep = Math.max(text.length - Number(detail), 0);
        text = text.slice(0, keep);
      }
    }
  }
  return text;
}
`,
  explanation: `Store **whole texts**, not edits. Two stacks do all the work:

- before every edit, the current text is pushed onto \`past\`;
- \`undo\` pushes the current text onto \`future\` and pops the latest one from \`past\`;
- \`redo\` does the opposite.

Because each stack is last-in, first-out, several undos step back one edit at a time, and redos replay them in the right order.

The rule people forget is clearing \`future\` on a new edit. Without it, \`["type:ab", "undo", "type:c", "redo"]\` would jump back to \`"ab"\` and throw away the \`c\` you just typed.

Splitting the action at the **first** colon (\`indexOf\`, then \`slice\`) keeps any later colons in the typed text; \`action.split(":")[1]\` would cut \`"type:a:b"\` down to \`"a"\`. And \`Math.max(..., 0)\` stops a large delete from reaching a negative length, where \`slice\` would count from the end instead.`,
  alternative: {
    code: `function editor(actions) {
  let history = [""];
  let at = 0;
  for (const action of actions) {
    if (action === "undo") {
      at = Math.max(at - 1, 0);
    } else if (action === "redo") {
      at = Math.min(at + 1, history.length - 1);
    } else {
      const text = history[at];
      const detail = action.slice(action.indexOf(":") + 1);
      const next = action.startsWith("type:")
        ? text + detail
        : text.slice(0, Math.max(text.length - Number(detail), 0));
      history = [...history.slice(0, at + 1), next];
      at = history.length - 1;
    }
  }
  return history[at];
}
`,
    note: "One list of every version and a position in it. Undo and redo only move the position; a new edit cuts off the versions after the position (that is the redo list being cleared) and adds the new one.",
  },
});
