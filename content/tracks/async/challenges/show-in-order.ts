import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// A pretend download: it settles after \`turns\` turns of the microtask queue.
// Leave everything below as it is.
async function job(spec) {
  for (let turn = 0; turn < spec.turns; turn++) {
    await null;
  }
  if (spec.error !== undefined) {
    throw new Error(spec.error);
  }
  return spec.value;
}

// The tests call readBook. It logs when each chapter arrives and when
// your code shows something.
async function readBook(specs) {
  const log = [];
  const chapters = specs.map((spec, index) =>
    job(spec).then(
      (value) => {
        log.push(\`arrived \${index + 1}\`);
        return value;
      },
      (error) => {
        log.push(\`arrived \${index + 1}\`);
        throw error;
      },
    ),
  );
  const show = (text) => {
    log.push(\`show \${text}\`);
  };
  const shown = await showInOrder(chapters, show);
  for (let turn = 0; turn < 100; turn++) {
    await null; // let anything still running finish
  }
  return { shown, log };
}
`;

export default defineChallenge({
  id: "show-in-order",
  track: "async",
  title: "Show chapters as soon as you can",
  difficulty: "medium",
  access: "pro",
  concepts: ["async-await", "promises", "loops", "error-handling", "loading-states"],
  statement: `A reading app downloads every chapter of a book at the same time, so they arrive in any order. Readers start at chapter 1, so the app shows chapters **in order**, and each one **as soon as** it and every chapter before it have arrived. Waiting for the whole book would leave readers staring at a spinner.

Write the async function \`showInOrder(chapters, show)\`:

- \`chapters\` is an array of promises, one per chapter, already downloading.
- Call \`show(text)\` once per chapter, in chapter order, at the earliest moment you can.
- If a chapter fails, show \`"chapter <n> is missing"\` in its place (\`n\` counts from 1) and carry on with the next one.
- When every chapter has been shown, return how many were shown with their real text.

The tests call \`readBook(specs)\`. It starts one pretend download per spec (\`{ turns, value }\` arrives after that many turns of the microtask queue; \`{ turns, error }\` fails), and returns what your function returned and a \`log\` of every arrival and every \`show\`. Leave it as it is.

\`\`\`js
readBook([
  { turns: 20, value: "One" },
  { turns: 5, value: "Two" },
  { turns: 40, value: "Three" },
]);
// { shown: 3, log: ["arrived 2", "arrived 1", "show One", "show Two",
//                   "arrived 3", "show Three"] }
\`\`\`

Chapter 2 arrives first but must wait for chapter 1. Once chapter 1 arrives, both are shown at once, before chapter 3 has arrived.`,
  functionName: "readBook",
  starter: `async function showInOrder(chapters, show) {
  // 1. Go through the chapters in order.
  // 2. Wait for the current chapter only. The later ones keep downloading
  //    while you wait, and any that already arrived will not make you wait.
  // 3. Show its text, or "chapter <n> is missing" if it failed, and count
  //    the real ones.
  // This version waits for the whole book before showing anything:
  const texts = await Promise.all(chapters);
  texts.forEach((text) => show(text));
  return texts.length;
}

${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          { turns: 20, value: "One" },
          { turns: 5, value: "Two" },
          { turns: 40, value: "Three" },
        ],
      ],
      expected: {
        shown: 3,
        log: ["arrived 2", "arrived 1", "show One", "show Two", "arrived 3", "show Three"],
      },
    },
    {
      args: [
        [
          { turns: 5, value: "Intro" },
          { turns: 30, error: "timeout" },
          { turns: 55, value: "End" },
        ],
      ],
      expected: {
        shown: 2,
        log: [
          "arrived 1",
          "show Intro",
          "arrived 2",
          "show chapter 2 is missing",
          "arrived 3",
          "show End",
        ],
      },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: { shown: 0, log: [] }, label: "an empty book" },
    {
      args: [[{ turns: 3, value: "Only" }]],
      expected: { shown: 1, log: ["arrived 1", "show Only"] },
      label: "a single chapter",
    },
    {
      args: [
        [
          { turns: 80, value: "A" },
          { turns: 60, value: "B" },
          { turns: 40, value: "C" },
          { turns: 20, value: "D" },
        ],
      ],
      expected: {
        shown: 4,
        log: [
          "arrived 4",
          "arrived 3",
          "arrived 2",
          "arrived 1",
          "show A",
          "show B",
          "show C",
          "show D",
        ],
      },
      label: "chapters arrive in reverse: nothing can show until the first",
    },
    {
      args: [
        [
          { turns: 5, value: "A" },
          { turns: 30, value: "B" },
          { turns: 55, value: "C" },
        ],
      ],
      expected: {
        shown: 3,
        log: ["arrived 1", "show A", "arrived 2", "show B", "arrived 3", "show C"],
      },
      label: "chapters arrive in order: each shows at once",
    },
    {
      args: [
        [
          { turns: 30, error: "lost" },
          { turns: 5, value: "Two" },
        ],
      ],
      expected: {
        shown: 1,
        log: ["arrived 2", "arrived 1", "show chapter 1 is missing", "show Two"],
      },
      label: "the first chapter fails after the second has arrived",
    },
    {
      args: [
        [
          { turns: 5, error: "e1" },
          { turns: 30, error: "e2" },
        ],
      ],
      expected: {
        shown: 0,
        log: ["arrived 1", "show chapter 1 is missing", "arrived 2", "show chapter 2 is missing"],
      },
      label: "every chapter fails",
    },
    {
      args: [
        [
          { turns: 30, value: "P1" },
          { turns: 55, value: "P2" },
          { turns: 5, value: "P3" },
          { turns: 80, value: "P4" },
        ],
      ],
      expected: {
        shown: 4,
        log: [
          "arrived 3",
          "arrived 1",
          "show P1",
          "arrived 2",
          "show P2",
          "show P3",
          "arrived 4",
          "show P4",
        ],
      },
      label: "a later chapter waits for a gap to fill",
    },
  ],
  solution: `async function showInOrder(chapters, show) {
  let shown = 0;
  for (let i = 0; i < chapters.length; i++) {
    try {
      show(await chapters[i]);
      shown++;
    } catch (error) {
      show(\`chapter \${i + 1} is missing\`);
    }
  }
  return shown;
}

${DRIVER}`,
  explanation: `The downloads were started before \`showInOrder\` was called, so they all run at the same time whatever this function does. Its only job is to decide **when to wait**.

Waiting for chapters one by one in order is exactly the rule: \`await chapters[i]\` pauses until chapter \`i\` is ready. Chapters after it keep downloading meanwhile. When the loop reaches a chapter that has already arrived, \`await\` gives its value back almost at once, so a run of ready chapters is shown in one quick burst, as with \`"show One"\` and \`"show Two"\` above.

This is the one case where \`await\` inside a loop is not slow: the waiting overlaps because the work was started earlier. \`await\` in a loop is only slow when the loop is what **starts** each piece of work.

The \`try\`/\`catch\` sits inside the loop, around one chapter, so a failure replaces that chapter and the loop carries on. Around the whole loop it would stop at the first failure.

The starter's \`Promise.all\` gives the right text in the right order, but too late: nothing shows until the slowest chapter has arrived, and one failure hides the whole book.`,
  alternative: {
    code: `function showInOrder(chapters, show) {
  let shown = 0;
  let chain = Promise.resolve();
  chapters.forEach((chapter, i) => {
    chain = chain
      .then(() => chapter)
      .then(
        (text) => {
          show(text);
          shown++;
        },
        () => show(\`chapter \${i + 1} is missing\`),
      );
  });
  return chain.then(() => shown);
}

${DRIVER}`,
    note: "Build one promise chain in chapter order: each link first waits for the chain so far (every earlier chapter is shown), then for its own chapter. The second callback of then handles a failed chapter, so the chain itself never breaks.",
  },
});
