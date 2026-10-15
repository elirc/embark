import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "make-the-total",
  track: "functions",
  title: "Make the total",
  difficulty: "hard",
  access: "pro",
  concepts: ["functions", "recursion", "rest-parameters", "base-case", "logical-operators"],
  statement: `You have some vouchers, each worth a different amount, and you want to spend exactly \`target\`. Can you pick some of them so they add up to exactly that?

Finish the function \`canMakeTotal(target, ...numbers)\` so it returns \`true\` when some of the numbers add up to exactly \`target\`, and \`false\` otherwise.

- Each number can be used **at most once**. Equal numbers are separate vouchers.
- Picking no numbers at all adds up to \`0\`.
- The numbers can be negative.

| Call | Returns |
| --- | --- |
| \`canMakeTotal(10, 3, 7, 2)\` | \`true\` |
| \`canMakeTotal(6, 4, 5)\` | \`false\` |
| \`canMakeTotal(0)\` | \`true\` |

For \`10\` from \`3, 7, 2\`: \`3 + 7\` works. Every number gives you two choices, **use it** or **skip it**, and each choice leaves a smaller problem: the same question about the numbers after it.`,
  functionName: "canMakeTotal",
  starter: `function canMakeTotal(target, ...numbers) {
  // A helper that looks at one position in numbers at a time helps:
  // 1. Base case: no numbers left. Did you hit the target exactly?
  // 2. Try using the current number: what target is left for the rest?
  // 3. Try skipping it. If either choice works, the answer is true.
  return false;
}
`,
  visibleTests: [
    { args: [10, 3, 7, 2], expected: true },
    { args: [6, 4, 5], expected: false },
    { args: [0], expected: true },
  ],
  hiddenTests: [
    { args: [5], expected: false, label: "no numbers to use" },
    { args: [8, 8], expected: true, label: "one number on its own" },
    { args: [0, 5, 6], expected: true, label: "zero needs no numbers at all" },
    { args: [6, 3], expected: false, label: "each number can be used only once" },
    { args: [9, 3, 3, 3], expected: true, label: "equal numbers are separate vouchers" },
    { args: [-2, 5, -7, 1], expected: true, label: "negative numbers" },
    { args: [30, 2, 4, 6, 8, 10, 12], expected: true, label: "several numbers needed" },
    { args: [31, 2, 4, 6, 8, 10, 12], expected: false, label: "an odd total from even numbers" },
  ],
  solution: `function canMakeFrom(numbers, index, target) {
  if (index === numbers.length) {
    return target === 0;
  }
  const useIt = canMakeFrom(numbers, index + 1, target - numbers[index]);
  return useIt || canMakeFrom(numbers, index + 1, target);
}

function canMakeTotal(target, ...numbers) {
  return canMakeFrom(numbers, 0, target);
}
`,
  explanation: `The rest parameter collects the numbers into an array. The helper \`canMakeFrom(numbers, index, target)\` asks: "using only the numbers from \`index\` onwards, can I make \`target\`?"

- **Base case:** no numbers are left, so the only total you can make is \`0\`.
- **Use it:** take \`numbers[index]\` off the target and ask the same question about the rest.
- **Skip it:** ask about the rest with the target unchanged.

Moving \`index\` forward after using a number is what stops it being used twice. Asking the same \`index\` again after using it would let \`3\` make \`6\`.

\`||\` short-circuits, so once one way works the other branch is never explored. In the worst case every number is tried both ways, so each extra number doubles the work: fine for a few vouchers, far too slow for a thousand.`,
  alternative: {
    code: `function canMakeTotal(target, ...numbers) {
  function search(index, left) {
    if (index === numbers.length) {
      return left === 0;
    }
    return search(index + 1, left - numbers[index]) || search(index + 1, left);
  }
  return search(0, target);
}
`,
    note: "Declare the helper inside canMakeTotal. It can see numbers through the scope chain, so only the two values that change, the position and what is left to make, need to be passed along.",
  },
});
