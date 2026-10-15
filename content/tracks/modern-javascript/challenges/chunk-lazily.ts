import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call chunkReport. Leave it as it is.
// It feeds chunks from a generator that counts how many items were pulled,
// keeps at most \`limit\` chunks (stopping its loop early), and reports.
function chunkReport(items, size, limit) {
  let pulled = 0;
  function* source() {
    for (const item of items) {
      pulled++;
      yield item;
    }
  }
  const kept = [];
  try {
    for (const chunk of chunks(source(), size)) {
      kept.push(chunk);
      if (kept.length === limit) {
        break;
      }
    }
  } catch (error) {
    return { error: \`\${error.name}: \${error.message}\`, pulled };
  }
  return { kept, pulled };
}
`;

export default defineChallenge({
  id: "chunk-lazily",
  track: "modern-javascript",
  title: "Chunks, one at a time",
  difficulty: "medium",
  access: "pro",
  concepts: ["generator", "iterator", "lazy-evaluation", "range-error"],
  statement: `An upload tool sends rows to a server in batches of 100. The rows come from an iterable that reads a huge file, so you must not read it all first. Write a generator function \`chunks(iterable, size)\` that yields arrays of \`size\` items, in order, with a shorter last array if the items run out.

- It must be **lazy**: to hand out a chunk, it pulls exactly the items in that chunk, never one more. When the loop using it stops early, no extra items have been read.
- A \`size\` that is not a whole number of 1 or more throws a \`RangeError\` with the message \`"size must be a whole number of at least 1"\` as soon as the first chunk is asked for.
- No empty chunk is ever yielded.

The starter includes \`chunkReport(items, size, limit)\`. It feeds \`chunks\` from a generator that counts how many items were **pulled**, keeps at most \`limit\` chunks (with \`break\`), and returns them with the count. The tests call \`chunkReport\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`chunkReport([1, 2, 3, 4, 5], 2, 10)\` | \`{ kept: [[1, 2], [3, 4], [5]], pulled: 5 }\` |
| \`chunkReport(["a", "b", "c", "d", "e", "f"], 3, 1)\` | \`{ kept: [["a", "b", "c"]], pulled: 3 }\` |

In the second call, the loop stops after one chunk, so only 3 items were read.`,
  functionName: "chunkReport",
  starter: `function* chunks(iterable, size) {
  // 1. Check size first (Number.isInteger helps).
  // 2. Fill an array with for...of; the moment it reaches size, yield it and
  //    start a new one. Do not read the next item before yielding.
  // 3. After the loop, yield what is left, if anything.
  // This reads every item before yielding anything.
  const all = [...iterable];
  for (let i = 0; i < all.length; i += size) {
    yield all.slice(i, i + size);
  }
}

${DRIVER}`,
  visibleTests: [
    { args: [[1, 2, 3, 4, 5], 2, 10], expected: { kept: [[1, 2], [3, 4], [5]], pulled: 5 } },
    { args: [["a", "b", "c", "d", "e", "f"], 3, 1], expected: { kept: [["a", "b", "c"]], pulled: 3 } },
  ],
  hiddenTests: [
    { args: [[], 3, 10], expected: { kept: [], pulled: 0 }, label: "no items: no chunks at all" },
    { args: [[1, 2, 3, 4], 2, 10], expected: { kept: [[1, 2], [3, 4]], pulled: 4 }, label: "items fill the last chunk exactly" },
    { args: [[1, 2, 3, 4, 5, 6], 2, 2], expected: { kept: [[1, 2], [3, 4]], pulled: 4 }, label: "stopping early pulls nothing extra" },
    { args: [[7, 8], 5, 10], expected: { kept: [[7, 8]], pulled: 2 }, label: "fewer items than one chunk" },
    { args: [[1, 2, 3], 1, 10], expected: { kept: [[1], [2], [3]], pulled: 3 }, label: "a size of 1" },
    { args: [[1, 2, 3], 0, 10], expected: { error: "RangeError: size must be a whole number of at least 1", pulled: 0 }, label: "a size of 0" },
    { args: [[1, 2, 3], 1.5, 10], expected: { error: "RangeError: size must be a whole number of at least 1", pulled: 0 }, label: "a size that is not whole" },
    { args: [[0, null, false, ""], 3, 10], expected: { kept: [[0, null, false], [""]], pulled: 4 }, label: "falsy items are items" },
  ],
  solution: `function* chunks(iterable, size) {
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError("size must be a whole number of at least 1");
  }
  let chunk = [];
  for (const item of iterable) {
    chunk.push(item);
    if (chunk.length === size) {
      yield chunk;
      chunk = [];
    }
  }
  if (chunk.length > 0) {
    yield chunk;
  }
}

${DRIVER}`,
  explanation: `Laziness comes from **where** the \`yield\` sits. The generator pushes one item, and the moment the chunk is full it yields, pausing right there. It has not asked for the next item yet. If the loop that reads the chunks then \`break\`s, the generator is never resumed, so that next item is never read.

A common near miss checks the chunk size at the **start** of the next pass: read an item, notice the chunk was already full, yield it, then keep the new item for the next chunk. It gives the same chunks, but always reads one item too many, which the \`pulled\` count shows. With a file or a network stream behind the iterable, that extra read costs something real.

\`chunk = []\` starts a fresh array after each yield. Reusing the same array with \`chunk.length = 0\` would empty the chunk the caller just received, because the caller holds a reference to that very array.

Because a generator's body only starts on the first request, the \`RangeError\` is thrown there, inside the caller's loop, which is why the driver catches it around the loop.`,
  alternative: {
    code: `function* chunks(iterable, size) {
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError("size must be a whole number of at least 1");
  }
  const iterator = iterable[Symbol.iterator]();
  while (true) {
    const chunk = [];
    while (chunk.length < size) {
      const step = iterator.next();
      if (step.done) {
        if (chunk.length > 0) {
          yield chunk;
        }
        return;
      }
      chunk.push(step.value);
    }
    yield chunk;
  }
}

${DRIVER}`,
    note: "Drive the iterator by hand with next(): the inner loop stops calling next as soon as the chunk is full, so nothing extra is read. done tells you the items ran out, and a partly filled chunk is yielded before returning.",
  },
});
