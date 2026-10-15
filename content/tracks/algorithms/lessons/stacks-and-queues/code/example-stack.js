import { size, setCell } from "hoist/grid";

// Each column shows the stack after one operation, bottom of the stack at the bottom.
const ops = [
  ["push", "tomato"],
  ["push", "gold"],
  ["push", "teal"],
  ["pop"],
  ["push", "plum"],
  ["pop"],
  ["pop"],
];

size(ops.length, 4);
const stack = [];
ops.forEach(([op, colour], step) => {
  if (op === "push") {
    stack.push(colour);
  } else {
    console.log("popped", stack.pop());
  }
  stack.forEach((item, i) => setCell(step, 3 - i, item));
});
console.log("top now:", stack[stack.length - 1]);
