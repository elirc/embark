import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call tryAddTag. Leave it as it is.
function tryAddTag(notes, id, tag) {
  const before = JSON.stringify(notes);
  const result = addTag(notes, id, tag);
  return {
    result,
    newArray: result !== notes,
    inputUnchanged: JSON.stringify(notes) === before,
  };
}
`;

const ok = (result: unknown) => ({ result, newArray: true, inputUnchanged: true });

export default defineChallenge({
  id: "tag-a-note",
  track: "arrays-and-objects",
  title: "Tag a note without changing it",
  difficulty: "hard",
  access: "pro",
  concepts: ["references", "nested-data", "spread", "map", "copying"],
  statement: `A notes app keeps its notes in an array like this:

\`\`\`js
const notes = [
  { id: 1, text: "Buy milk", tags: ["home"] },
  { id: 2, text: "Call Sam", tags: [] },
];
\`\`\`

Finish \`addTag(notes, id, tag)\`. It returns a **new** array in which the note with that \`id\` has \`tag\` added to the end of its \`tags\`. If the note already has that tag, or no note has that \`id\`, the new array holds the same notes as before.

The catch: \`notes\` must not change at all. Not the array, not the note objects, and not their \`tags\` arrays. Other parts of the app still hold references to them.

The starter includes \`tryAddTag(notes, id, tag)\`, which calls your \`addTag\` and returns an object with three things: the \`result\`, \`newArray\` (is the result a different array from \`notes\`?) and \`inputUnchanged\` (does \`notes\` still look exactly as before?). The tests call \`tryAddTag\`. Leave it as it is.

\`\`\`js
tryAddTag(notes, 2, "phone");
// {
//   result: [
//     { id: 1, text: "Buy milk", tags: ["home"] },
//     { id: 2, text: "Call Sam", tags: ["phone"] },
//   ],
//   newArray: true,
//   inputUnchanged: true,
// }
\`\`\`

The starter already gets \`result\` right, but \`inputUnchanged\` comes out \`false\`. Find out why.`,
  functionName: "tryAddTag",
  starter: `function addTag(notes, id, tag) {
  const copy = [...notes];
  for (const note of copy) {
    if (note.id === id && !note.tags.includes(tag)) {
      note.tags.push(tag);
    }
  }
  return copy;
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          { id: 1, text: "Buy milk", tags: ["home"] },
          { id: 2, text: "Call Sam", tags: [] },
        ],
        2,
        "phone",
      ],
      expected: ok([
        { id: 1, text: "Buy milk", tags: ["home"] },
        { id: 2, text: "Call Sam", tags: ["phone"] },
      ]),
    },
    {
      args: [[{ id: 1, text: "Buy milk", tags: ["home"] }], 1, "home"],
      expected: ok([{ id: 1, text: "Buy milk", tags: ["home"] }]),
    },
  ],
  hiddenTests: [
    { args: [[], 1, "x"], expected: ok([]), label: "no notes at all" },
    {
      args: [[{ id: 1, text: "Plan trip", tags: ["travel"] }], 9, "urgent"],
      expected: ok([{ id: 1, text: "Plan trip", tags: ["travel"] }]),
      label: "no note has that id",
    },
    {
      args: [[{ id: 4, text: "Fix bike", tags: ["home", "weekend"] }], 4, "tools"],
      expected: ok([{ id: 4, text: "Fix bike", tags: ["home", "weekend", "tools"] }]),
      label: "the new tag goes at the end",
    },
    {
      args: [
        [
          { id: 1, text: "Water plants", tags: [] },
          { id: 2, text: "Pay rent", tags: ["money"] },
          { id: 3, text: "Read book", tags: [] },
        ],
        1,
        "home",
      ],
      expected: ok([
        { id: 1, text: "Water plants", tags: ["home"] },
        { id: 2, text: "Pay rent", tags: ["money"] },
        { id: 3, text: "Read book", tags: [] },
      ]),
      label: "the first of three notes",
    },
    {
      args: [
        [
          { id: 5, text: "Email Lin", tags: ["work"] },
          { id: 6, text: "Email Ola", tags: ["work"] },
        ],
        6,
        "today",
      ],
      expected: ok([
        { id: 5, text: "Email Lin", tags: ["work"] },
        { id: 6, text: "Email Ola", tags: ["work", "today"] },
      ]),
      label: "only the matching note changes",
    },
  ],
  solution: `function addTag(notes, id, tag) {
  return notes.map((note) => {
    if (note.id !== id || note.tags.includes(tag)) {
      return note;
    }
    return { ...note, tags: [...note.tags, tag] };
  });
}
${DRIVER}`,
  explanation: `The starter copies the array with \`[...notes]\`, but that is a **shallow copy**: a new array holding references to the **same** note objects. \`note.tags.push(tag)\` then changes the original note's \`tags\` array, which every other part of the app can see. The copy did not protect anything below the top level.

The solution copies only along the path that changes:

- \`map\` always returns a new array, so \`result !== notes\`.
- Notes that do not change are returned as they are. Sharing them is safe, because nothing changes them.
- The matching note becomes a new object, \`{ ...note, tags: ... }\`, with a new tags array, \`[...note.tags, tag]\`. The original note and its tags array are never touched.

This "copy what you change, share the rest" pattern is how many apps update nested data safely.`,
  alternative: {
    code: `function addTag(notes, id, tag) {
  const copy = JSON.parse(JSON.stringify(notes));
  for (const note of copy) {
    if (note.id === id && !note.tags.includes(tag)) {
      note.tags.push(tag);
    }
  }
  return copy;
}
${DRIVER}`,
    note: "A JSON round trip makes a deep copy: every object and array is rebuilt from text, so changing the copy cannot reach notes. It is short, but it copies every note even when only one changes, and JSON drops things it cannot store, such as undefined values, functions, Maps and Sets.",
  },
});
