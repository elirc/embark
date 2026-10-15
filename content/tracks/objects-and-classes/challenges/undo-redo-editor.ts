import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call edit. Leave it as it is.
// Each command is ["type", text], ["erase", count], ["undo"] or ["redo"].
// It records the text after every command, and what undo and redo returned.
function edit(commands) {
  const editor = new Editor();
  const texts = [];
  const answers = [];
  for (const [name, arg] of commands) {
    if (name === "type") {
      editor.type(arg);
    } else if (name === "erase") {
      editor.erase(arg);
    } else {
      answers.push(editor[name]());
    }
    texts.push(editor.text);
  }
  return { texts, answers, fields: Object.keys(editor) };
}
`;

export default defineChallenge({
  id: "undo-redo-editor",
  track: "objects-and-classes",
  title: "Undo and redo",
  difficulty: "medium",
  access: "pro",
  concepts: ["classes", "private-fields", "getters", "stack", "arrays"],
  statement: `Every text box needs **undo** and **redo**. Finish the \`Editor\` class:

| Member | Does |
| --- | --- |
| \`text\` | a getter for the current text; it starts as \`""\` |
| \`type(s)\` | adds \`s\` to the end of the text |
| \`erase(n)\` | removes the last \`n\` characters (all of them, if there are fewer) |
| \`undo()\` | puts back the text from before the latest edit and returns \`true\`; with nothing to undo, returns \`false\` |
| \`redo()\` | does again the edit that was last undone and returns \`true\`; with nothing to redo, returns \`false\` |

The rules that make undo feel right:

- An edit that changes nothing (\`type("")\`, \`erase(0)\`, or erasing from empty text) is not recorded: undo skips it.
- Any new edit **clears** the redo history. After undoing and then typing something new, there is nothing to redo.
- The text and both histories are private fields: the editor has no public fields at all.

A good way to think about it is two **stacks** of texts: the texts you can go back to, and the texts you can go forward to.

The starter includes \`edit(commands)\`, which runs commands on one editor and returns the text after each one, what every \`undo\` and \`redo\` returned, and the editor's public fields. The tests call \`edit\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`edit([["type", "cat"], ["type", "s"], ["undo"], ["redo"]])\` | \`{ texts: ["cat", "cats", "cat", "cats"], answers: [true, true], fields: [] }\` |
| \`edit([["type", "hello"], ["erase", 2], ["undo"], ["undo"], ["undo"]])\` | \`{ texts: ["hello", "hel", "hello", "", ""], answers: [true, true, false], fields: [] }\` |`,
  functionName: "edit",
  starter: `class Editor {
  // 1. Three private fields: the text, a stack of earlier texts (undo) and a
  //    stack of later texts (redo).
  // 2. A private helper that records a change: push the old text on the undo
  //    stack, set the new text, and empty the redo stack. Skip it when the
  //    text would not change.
  // 3. type and erase use the helper. erase(0) must not wipe the text!
  // 4. undo moves one text from the undo stack to the current text, pushing
  //    the current text on the redo stack. redo does the opposite.
  text = "";

  type(s) {
    this.text += s;
  }
}

${DRIVER}`,
  visibleTests: [
    {
      args: [[["type", "cat"], ["type", "s"], ["undo"], ["redo"]]],
      expected: { texts: ["cat", "cats", "cat", "cats"], answers: [true, true], fields: [] },
    },
    {
      args: [[["type", "hello"], ["erase", 2], ["undo"], ["undo"], ["undo"]]],
      expected: {
        texts: ["hello", "hel", "hello", "", ""],
        answers: [true, true, false],
        fields: [],
      },
    },
  ],
  hiddenTests: [
    {
      args: [[["undo"], ["redo"]]],
      expected: { texts: ["", ""], answers: [false, false], fields: [] },
      label: "nothing to undo or redo",
    },
    {
      args: [[["type", "ab"], ["erase", 0], ["undo"]]],
      expected: { texts: ["ab", "ab", ""], answers: [true], fields: [] },
      label: "erase(0) changes nothing and is not recorded",
    },
    {
      args: [[["type", "ab"], ["erase", 5], ["undo"]]],
      expected: { texts: ["ab", "", "ab"], answers: [true], fields: [] },
      label: "erasing more than there is",
    },
    {
      args: [[["type", "a"], ["type", "b"], ["undo"], ["type", "c"], ["redo"], ["undo"]]],
      expected: { texts: ["a", "ab", "a", "ac", "ac", "a"], answers: [true, false, true], fields: [] },
      label: "a new edit clears the redo history",
    },
    {
      args: [[["type", "x"], ["type", ""], ["erase", 3], ["erase", 1], ["undo"], ["undo"]]],
      expected: { texts: ["x", "x", "", "", "x", ""], answers: [true, true], fields: [] },
      label: "edits that change nothing are skipped by undo",
    },
    {
      args: [
        [
          ["type", "one"],
          ["type", " two"],
          ["type", " three"],
          ["undo"],
          ["undo"],
          ["redo"],
          ["redo"],
          ["redo"],
        ],
      ],
      expected: {
        texts: ["one", "one two", "one two three", "one two", "one", "one two", "one two three", "one two three"],
        answers: [true, true, true, true, false],
        fields: [],
      },
      label: "several undos, then redo all the way",
    },
  ],
  solution: `class Editor {
  #text = "";
  #back = [];
  #forward = [];

  get text() {
    return this.#text;
  }

  #change(next) {
    if (next === this.#text) {
      return;
    }
    this.#back.push(this.#text);
    this.#text = next;
    this.#forward = [];
  }

  type(s) {
    this.#change(this.#text + s);
  }

  erase(n) {
    this.#change(this.#text.slice(0, Math.max(this.#text.length - n, 0)));
  }

  undo() {
    if (this.#back.length === 0) {
      return false;
    }
    this.#forward.push(this.#text);
    this.#text = this.#back.pop();
    return true;
  }

  redo() {
    if (this.#forward.length === 0) {
      return false;
    }
    this.#back.push(this.#text);
    this.#text = this.#forward.pop();
    return true;
  }
}

${DRIVER}`,
  explanation: `Undo and redo are two stacks of whole texts. Undo pops the latest earlier text and pushes the current one on the redo stack; redo does the mirror image. Because both use \`push\` and \`pop\`, the most recent change is always the one that comes back first.

All edits go through one private method, \`#change(next)\`, so the three rules live in one place:

- if \`next\` equals the current text, nothing is recorded;
- otherwise the old text goes on the undo stack;
- and the redo stack is emptied. Keeping redo after a new edit would let redo bring back text from a different "timeline", which surprises users.

\`erase\` has a classic trap. \`text.slice(0, -n)\` looks neat, but \`slice(0, -0)\` is \`slice(0, 0)\`, the **empty** string: \`erase(0)\` would wipe everything. Working out the end index as \`Math.max(length - n, 0)\` handles \`0\` and counts larger than the text.

Storing whole texts is simple and fine for short text. Real editors store the **changes** instead (what was inserted or removed, and where), so a long document does not get copied on every key press.`,
  alternative: {
    code: `class Editor {
  #history = [""]; // every text, oldest first
  #at = 0; // the index of the current text in history

  get text() {
    return this.#history[this.#at];
  }

  #change(next) {
    if (next !== this.text) {
      this.#history = this.#history.slice(0, this.#at + 1);
      this.#history.push(next);
      this.#at++;
    }
  }

  type(s) {
    this.#change(this.text + s);
  }

  erase(n) {
    const keep = this.text.length - n;
    this.#change(keep > 0 ? this.text.slice(0, keep) : "");
  }

  undo() {
    if (this.#at === 0) {
      return false;
    }
    this.#at--;
    return true;
  }

  redo() {
    if (this.#at === this.#history.length - 1) {
      return false;
    }
    this.#at++;
    return true;
  }
}

${DRIVER}`,
    note: "One list of every text plus a position in it. Undo and redo just move the position; a new edit cuts off everything after the position before adding the new text, which is how redo history gets cleared.",
  },
});
