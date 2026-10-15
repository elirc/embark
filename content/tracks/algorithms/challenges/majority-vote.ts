import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call countVotes. Leave it as it is.
// spec is a list of votes, or { size, kind } for a big list built here: kind
// "winner" makes "teal" win narrowly, kind "split" splits the votes exactly in half.
function countVotes(spec) {
  let votes = spec;
  if (!Array.isArray(spec)) {
    votes = [];
    for (let i = 0; i < spec.size; i++) {
      if (spec.kind === "winner") {
        votes.push(i % 2 === 0 ? "teal" : \`colour\${(i * 31) % 1000}\`);
      } else {
        votes.push(i % 2 === 0 ? "red" : "blue");
      }
    }
  }
  return majority(votes);
}
`;

export default defineChallenge({
  id: "majority-vote",
  track: "algorithms",
  title: "Is there a majority?",
  difficulty: "easy",
  access: "pro",
  concepts: ["hash-map", "frequency-count", "map-collection", "time-complexity"],
  statement: `A club votes on its new colour. A colour wins only with a **majority**: more than half of all the votes. Write \`majority(votes)\` that returns the winning colour, or \`null\` if no colour has more than half. Votes are compared exactly: \`"Red"\` and \`"red"\` are different colours.

| Call | Returns |
| --- | --- |
| \`countVotes(["red", "blue", "red"])\` | \`"red"\` |
| \`countVotes(["red", "blue"])\` | \`null\`: exactly half is not more than half |
| \`countVotes(["green"])\` | \`"green"\` |

The starter includes \`countVotes(spec)\`, which passes a list of votes to your function, or builds a big list for the largest tests. The tests call \`countVotes\`. Leave it as it is.

Constraints: up to 200,000 votes. Counting each vote's colour by walking the whole list again is O(n²): far too slow for the largest hidden tests. Aim for **O(n)** time: one pass that counts with a \`Map\` is enough.`,
  functionName: "countVotes",
  starter: `function majority(votes) {
  // 1. Count each colour in one pass, with a Map from colour to count.
  // 2. Return the colour whose count is more than votes.length / 2.
  // This recounts the whole list for every vote: O(n²).
  for (const vote of votes) {
    let count = 0;
    for (const other of votes) {
      if (other === vote) {
        count++;
      }
    }
    if (count > votes.length / 2) {
      return vote;
    }
  }
  return null;
}

${DRIVER}`,
  visibleTests: [
    { args: [["red", "blue", "red"]], expected: "red" },
    { args: [["red", "blue"]], expected: null },
    { args: [["green"]], expected: "green" },
  ],
  hiddenTests: [
    { args: [[]], expected: null, label: "no votes at all" },
    { args: [["a", "b", "c", "a", "b", "a", "a"]], expected: "a", label: "a majority spread out" },
    { args: [["a", "b", "c", "a", "b", "a"]], expected: null, label: "the most votes, but not more than half" },
    { args: [["Red", "red", "red"]], expected: "red", label: "capitals make a different colour" },
    { args: [{ size: 200_001, kind: "winner" }], expected: "teal", label: "200,001 votes with a winner (too slow at O(n²))" },
    { args: [{ size: 200_000, kind: "split" }], expected: null, label: "200,000 votes split exactly in half (too slow at O(n²))" },
  ],
  solution: `function majority(votes) {
  const counts = new Map();
  for (const vote of votes) {
    const count = (counts.get(vote) ?? 0) + 1;
    counts.set(vote, count);
    if (count > votes.length / 2) {
      return vote;
    }
  }
  return null;
}

${DRIVER}`,
  explanation: `A \`Map\` from colour to count answers "how many votes has this colour had?" in one step, so one pass counts everything: **O(n)** time, and memory for one entry per different colour.

The solution even stops early: the moment a colour's count passes half of all votes, nothing later can change the result.

"More than half" is the rule, so the comparison is \`count > votes.length / 2\`. With 2 votes, a colour needs more than 1, so a 1-1 split has no winner. Writing \`>=\` is the classic off-by-one mistake here.

The starter is correct but recounts the whole list for each vote. When there is no majority it never stops early, so it does n × n steps: 40 billion for the tied test.

There is also a clever O(1)-memory method, the **Boyer-Moore majority vote**, shown as the alternative.`,
  alternative: {
    code: `function majority(votes) {
  let candidate = null;
  let lead = 0;
  for (const vote of votes) {
    if (lead === 0) {
      candidate = vote;
    }
    lead += vote === candidate ? 1 : -1;
  }
  let count = 0;
  for (const vote of votes) {
    if (vote === candidate) {
      count++;
    }
  }
  return count > votes.length / 2 ? candidate : null;
}

${DRIVER}`,
    note: "Boyer-Moore: pair each vote for the current candidate against a vote for something else; a true majority always survives the pairing as the last candidate. A second pass checks that the candidate really has more than half, since the first pass always leaves some candidate.",
  },
});
