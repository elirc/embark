import { defineChallenge } from "@/lib/content/define";

const ok = (order: string[]) => ({ order, cycle: null });
const loop = (cycle: string[]) => ({ order: null, cycle });

export default defineChallenge({
  id: "import-order",
  track: "modern-javascript",
  title: "Which module runs first?",
  difficulty: "hard",
  access: "pro",
  concepts: ["modules", "import", "recursion", "depth-first-search", "sets"],
  statement: `When a program is split into modules, each file lists the files it imports. Before a module's own code runs, every module it imports must have run, in the order the imports are written, and each module runs only **once**, however many files import it.

Write \`importOrder(graph, entry)\`. \`graph\` maps each file to the list of files it imports; \`entry\` is the file the program starts from. Return \`{ order, cycle: null }\`, where \`order\` lists the files in the order they run.

\`\`\`js
const graph = {
  "main.js": ["ui.js", "data.js"],
  "ui.js": ["format.js"],
  "data.js": ["format.js"],
  "format.js": [],
};
importOrder(graph, "main.js");
// { order: ["format.js", "ui.js", "data.js", "main.js"], cycle: null }
\`\`\`

Follow the imports **depth first**: to run a file, first run its first import (and everything that one needs), then its second import, and so on, and only then the file itself. Skip a file that has already run.

More rules:

- A file that is not a key in \`graph\` (a library such as \`"hoist/pen"\`) imports nothing.
- Files the entry never reaches, directly or indirectly, are left out.
- If following the imports leads back to a file that is still waiting for its own imports, the files form a **cycle**, and there is no order in which each runs after everything it needs. Return \`{ order: null, cycle }\` instead, where \`cycle\` is the chain of files from that file back to itself, in the order you followed them. Report the first cycle you meet.

\`\`\`js
importOrder({ "a.js": ["b.js"], "b.js": ["c.js"], "c.js": ["a.js"] }, "a.js");
// { order: null, cycle: ["a.js", "b.js", "c.js", "a.js"] }
\`\`\`

(Real JavaScript modules do allow cycles, with rules for which half-loaded values each side sees. Many teams still treat a cycle as a mistake, which is the rule here.)`,
  functionName: "importOrder",
  starter: `function importOrder(graph, entry) {
  const order = [];
  function visit(file) {
    for (const dependency of graph[file]) {
      visit(dependency);
    }
    order.push(file);
  }
  visit(entry);
  return { order, cycle: null };
}
`,
  visibleTests: [
    {
      args: [
        {
          "main.js": ["ui.js", "data.js"],
          "ui.js": ["format.js"],
          "data.js": ["format.js"],
          "format.js": [],
        },
        "main.js",
      ],
      expected: ok(["format.js", "ui.js", "data.js", "main.js"]),
    },
    {
      args: [{ "app.js": ["hoist/pen", "shapes.js"], "shapes.js": ["hoist/pen"] }, "app.js"],
      expected: ok(["hoist/pen", "shapes.js", "app.js"]),
    },
    {
      args: [{ "a.js": ["b.js"], "b.js": ["c.js"], "c.js": ["a.js"] }, "a.js"],
      expected: loop(["a.js", "b.js", "c.js", "a.js"]),
    },
  ],
  hiddenTests: [
    { args: [{ "solo.js": [] }, "solo.js"], expected: ok(["solo.js"]), label: "one file" },
    { args: [{}, "index.js"], expected: ok(["index.js"]), label: "the entry is not in the graph" },
    {
      args: [{ "main.js": ["a.js"], "a.js": [], "unused.js": ["a.js"] }, "main.js"],
      expected: ok(["a.js", "main.js"]),
      label: "unreachable files are left out",
    },
    {
      args: [{ "loop.js": ["loop.js"] }, "loop.js"],
      expected: loop(["loop.js", "loop.js"]),
      label: "a file that imports itself",
    },
    {
      args: [
        { "main.js": ["log.js", "x.js"], "log.js": [], "x.js": ["y.js"], "y.js": ["x.js"] },
        "main.js",
      ],
      expected: loop(["x.js", "y.js", "x.js"]),
      label: "a cycle that does not include the entry",
    },
    {
      args: [
        {
          "main.js": ["b.js", "a.js"],
          "a.js": ["c.js"],
          "b.js": ["c.js", "d.js"],
          "c.js": [],
          "d.js": [],
        },
        "main.js",
      ],
      expected: ok(["c.js", "d.js", "b.js", "a.js", "main.js"]),
      label: "import order is followed, not the alphabet",
    },
  ],
  solution: `function importOrder(graph, entry) {
  const order = [];
  const done = new Set();
  const path = [];

  function visit(file) {
    if (done.has(file)) {
      return null;
    }
    const start = path.indexOf(file);
    if (start !== -1) {
      return [...path.slice(start), file];
    }
    path.push(file);
    for (const dependency of graph[file] ?? []) {
      const cycle = visit(dependency);
      if (cycle) {
        return cycle;
      }
    }
    path.pop();
    done.add(file);
    order.push(file);
    return null;
  }

  const cycle = visit(entry);
  return cycle ? { order: null, cycle } : { order, cycle: null };
}
`,
  explanation: `This is a **depth-first search** that records each file **after** its imports, which gives a **topological order**: every file comes after everything it depends on.

Each file is in one of three states:

- **done** (in the \`done\` Set): it has run. Visiting it again does nothing, which is how a shared import like \`format.js\` runs once.
- **in progress** (on \`path\`): its imports are still being followed. \`path\` is the chain from the entry to the current file. Meeting one of these files again means the imports loop back, so the cycle is the part of \`path\` from that file onwards, plus the file once more to close the loop.
- **not seen**: push it on \`path\`, visit its imports in order, then pop it, mark it done and add it to \`order\`.

A found cycle is returned up through every \`visit\` call unchanged, so the search stops at the first one.

\`graph[file] ?? []\` gives library files with no entry an empty import list. The starter had none of this: it crashed on \`"hoist/pen"\` (it tried to loop over \`undefined\`), listed \`format.js\` twice, and on a cycle called itself until the call stack ran out.`,
  alternative: {
    code: `function importOrder(graph, entry) {
  const order = [];
  const state = new Map();
  const stack = [{ file: entry, next: 0 }];
  state.set(entry, "in progress");

  while (stack.length > 0) {
    const frame = stack[stack.length - 1];
    const imports = graph[frame.file] ?? [];
    if (frame.next === imports.length) {
      stack.pop();
      state.set(frame.file, "done");
      order.push(frame.file);
      continue;
    }
    const dependency = imports[frame.next];
    frame.next += 1;
    if (state.get(dependency) === "in progress") {
      const files = stack.map((f) => f.file);
      return { order: null, cycle: [...files.slice(files.indexOf(dependency)), dependency] };
    }
    if (!state.has(dependency)) {
      state.set(dependency, "in progress");
      stack.push({ file: dependency, next: 0 });
    }
  }
  return { order, cycle: null };
}
`,
    note: "The same depth-first search without recursion: an explicit stack of frames, each remembering which import to follow next. A Map holds each file's state. Very deep import chains cannot overflow the call stack this way.",
  },
});
