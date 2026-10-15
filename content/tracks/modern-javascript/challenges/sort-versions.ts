import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call sortReport. Leave it as it is.
function sortReport(list) {
  const before = [...list];
  const sorted = sortVersions(list);
  return { sorted, inputUnchanged: list.length === before.length && list.every((v, i) => v === before[i]) };
}
`;

const semverOrder = [
  "1.0.0-alpha",
  "1.0.0-alpha.1",
  "1.0.0-alpha.beta",
  "1.0.0-beta",
  "1.0.0-beta.2",
  "1.0.0-beta.11",
  "1.0.0-rc.1",
  "1.0.0",
];

export default defineChallenge({
  id: "sort-versions",
  track: "modern-javascript",
  title: "Sort version numbers",
  difficulty: "medium",
  access: "pro",
  concepts: ["regular-expression", "capture-group", "compare-function", "array-sort"],
  statement: `Software versions look like \`"1.10.0"\` or \`"2.0.0-beta.2"\`. Sorting them as text puts \`"1.10.0"\` before \`"1.9.0"\`, which is wrong. Write \`sortVersions(list)\` that returns a **new** array of the versions from oldest to newest, leaving \`list\` unchanged.

A version is \`MAJOR.MINOR.PATCH\` (three whole numbers), optionally followed by \`-\` and a **pre-release** label made of pieces separated by dots (\`beta.2\`), and optionally starting with \`v\` (kept in the output as written).

The rules:

1. Compare major, then minor, then patch, as **numbers**.
2. If those are equal, a version **with** a pre-release label comes **before** the same version without one (\`1.0.0-rc.1\` is older than \`1.0.0\`).
3. Two labels are compared piece by piece: two pieces made only of digits compare as numbers; a digits-only piece comes before a piece with letters; two pieces with letters compare as text (\`<\`). If every piece so far is equal, the label with fewer pieces comes first.
4. Versions that are equal by these rules (such as \`"v1.0.0"\` and \`"1.0.0"\`) keep their order from \`list\`.

The starter includes \`sortReport(list)\`, which returns your result and whether \`list\` was left unchanged. The tests call \`sortReport\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`sortReport(["1.10.0", "1.9.2", "1.2.10"])\` | \`{ sorted: ["1.2.10", "1.9.2", "1.10.0"], inputUnchanged: true }\` |
| \`sortReport(["1.0.0", "1.0.0-beta", "1.0.0-alpha"])\` | \`{ sorted: ["1.0.0-alpha", "1.0.0-beta", "1.0.0"], inputUnchanged: true }\` |`,
  functionName: "sortReport",
  starter: `function sortVersions(list) {
  // 1. Parse each version with a regular expression:
  //    /^v?(\\d+)\\.(\\d+)\\.(\\d+)(?:-(.+))?$/ gives major, minor, patch and the label.
  // 2. Write a compare function that follows the rules, in order.
  // 3. Sort a copy ([...list]), not list itself.
  return list.sort();
}

${DRIVER}`,
  visibleTests: [
    { args: [["1.10.0", "1.9.2", "1.2.10"]], expected: { sorted: ["1.2.10", "1.9.2", "1.10.0"], inputUnchanged: true } },
    {
      args: [["1.0.0", "1.0.0-beta", "1.0.0-alpha"]],
      expected: { sorted: ["1.0.0-alpha", "1.0.0-beta", "1.0.0"], inputUnchanged: true },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: { sorted: [], inputUnchanged: true }, label: "an empty list" },
    {
      args: [[...semverOrder].reverse()],
      expected: { sorted: semverOrder, inputUnchanged: true },
      label: "every pre-release rule at once",
    },
    {
      args: [["v2.0.0", "10.0.0", "2.0.0", "v1.99.99"]],
      expected: { sorted: ["v1.99.99", "v2.0.0", "2.0.0", "10.0.0"], inputUnchanged: true },
      label: "a leading v is ignored, and equal versions keep their order",
    },
    {
      args: [["0.0.1", "0.1.0", "0.0.10", "1.0.0"]],
      expected: { sorted: ["0.0.1", "0.0.10", "0.1.0", "1.0.0"], inputUnchanged: true },
      label: "each part compared as a number",
    },
    {
      args: [["2.0.0-rc.10", "2.0.0-rc.9", "2.0.0-rc.9.1"]],
      expected: { sorted: ["2.0.0-rc.9", "2.0.0-rc.9.1", "2.0.0-rc.10"], inputUnchanged: true },
      label: "label pieces compared as numbers, and a longer label after a shorter one",
    },
    {
      args: [["3.1.4", "3.1.4"]],
      expected: { sorted: ["3.1.4", "3.1.4"], inputUnchanged: true },
      label: "the same version twice",
    },
  ],
  solution: `function parse(version) {
  const [, major, minor, patch, label] = version.match(/^v?(\\d+)\\.(\\d+)\\.(\\d+)(?:-(.+))?$/);
  return {
    numbers: [Number(major), Number(minor), Number(patch)],
    label: label === undefined ? null : label.split("."),
  };
}

const isDigits = (piece) => /^\\d+$/.test(piece);

function comparePieces(a, b) {
  if (isDigits(a) && isDigits(b)) {
    return Number(a) - Number(b);
  }
  if (isDigits(a) !== isDigits(b)) {
    return isDigits(a) ? -1 : 1;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareVersions(x, y) {
  const a = parse(x);
  const b = parse(y);
  for (let i = 0; i < 3; i++) {
    if (a.numbers[i] !== b.numbers[i]) {
      return a.numbers[i] - b.numbers[i];
    }
  }
  if (a.label === null || b.label === null) {
    return (a.label === null ? 1 : 0) - (b.label === null ? 1 : 0);
  }
  for (let i = 0; i < Math.min(a.label.length, b.label.length); i++) {
    const result = comparePieces(a.label[i], b.label[i]);
    if (result !== 0) {
      return result;
    }
  }
  return a.label.length - b.label.length;
}

function sortVersions(list) {
  return [...list].sort(compareVersions);
}

${DRIVER}`,
  explanation: `The work splits into two jobs: **parsing** each text into parts you can compare, and a **compare function** that applies the rules in order.

\`/^v?(\\d+)\\.(\\d+)\\.(\\d+)(?:-(.+))?$/\` does the parsing. \`v?\` allows the prefix, three groups capture the numbers, and \`(?:-(.+))?\` is an optional dash with the label captured inside. When there is no label, that capture is \`undefined\`.

The compare function returns as soon as one rule decides:

- Numbers are compared with subtraction, which gives a negative, zero or positive result, the shape \`sort\` expects. Comparing the texts \`"10"\` and \`"9"\` is the classic bug: text compares character by character, and \`"1"\` comes before \`"9"\`.
- \`(a.label === null ? 1 : 0) - (b.label === null ? 1 : 0)\` turns "has no label" into a 1, so a released version sorts after its pre-releases.
- Label pieces follow rule 3, and when one label runs out first, the shorter one wins: \`rc.9\` before \`rc.9.1\`.

\`[...list].sort(...)\` sorts a copy: \`sort\` changes the array it is called on. And because \`sort\` is **stable**, versions that compare as \`0\` stay in their original order, which is rule 4 with no extra code.

These are the rules of **semantic versioning**, which package managers such as npm use to pick versions.`,
  alternative: {
    code: `function sortKey(version) {
  const [core, ...rest] = version.replace(/^v/, "").split("-");
  const label = rest.join("-");
  return {
    numbers: core.split(".").map(Number),
    pieces: label === "" ? null : label.split("."),
  };
}

function sortVersions(list) {
  const keyed = list.map((version) => ({ version, key: sortKey(version) }));
  keyed.sort((p, q) => {
    const a = p.key;
    const b = q.key;
    const byNumber = a.numbers.map((n, i) => n - b.numbers[i]).find((d) => d !== 0);
    if (byNumber !== undefined) {
      return byNumber;
    }
    if (a.pieces === null || b.pieces === null) {
      return (a.pieces === null) - (b.pieces === null);
    }
    for (let i = 0; i < a.pieces.length && i < b.pieces.length; i++) {
      const x = a.pieces[i];
      const y = b.pieces[i];
      const xNum = /^\\d+$/.test(x);
      const yNum = /^\\d+$/.test(y);
      let d = 0;
      if (xNum && yNum) {
        d = Number(x) - Number(y);
      } else if (xNum !== yNum) {
        d = xNum ? -1 : 1;
      } else if (x !== y) {
        d = x < y ? -1 : 1;
      }
      if (d !== 0) {
        return d;
      }
    }
    return a.pieces.length - b.pieces.length;
  });
  return keyed.map((entry) => entry.version);
}

${DRIVER}`,
    note: "Parse each version once up front and sort the parsed pairs, instead of parsing inside the compare function, which sort may call many times per item. A pre-release label may itself contain dashes, so everything after the first dash is joined back together.",
  },
});
