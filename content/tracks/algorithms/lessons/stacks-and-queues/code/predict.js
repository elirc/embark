const stack = [];
const queue = [];
for (const item of ["a", "b", "c"]) {
  stack.push(item);
  queue.push(item);
}
console.log(stack.pop(), queue.shift());
stack.push("d");
queue.push("d");
console.log(stack.pop(), stack.pop());
console.log(queue.shift(), queue.shift());
