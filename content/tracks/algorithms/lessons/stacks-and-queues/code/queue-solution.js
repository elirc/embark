// A queue that never shifts: items stay put and head marks the front.
class Queue {
  constructor() {
    this.items = [];
    this.head = 0;
  }

  enqueue(item) {
    this.items.push(item);
  }

  dequeue() {
    if (this.size === 0) {
      return undefined;
    }
    const item = this.items[this.head];
    this.head++;
    return item;
  }

  get size() {
    return this.items.length - this.head;
  }
}

// The checks call runQueue. Leave it as it is.
function runQueue(ops) {
  const queue = new Queue();
  const out = [];
  for (const [op, item] of ops) {
    if (op === "enqueue") {
      queue.enqueue(item);
    } else {
      out.push(queue.dequeue() ?? "empty");
    }
  }
  out.push(queue.size);
  return out;
}

console.log(runQueue([["enqueue", "a"], ["enqueue", "b"], ["dequeue"], ["enqueue", "c"], ["dequeue"]]));
