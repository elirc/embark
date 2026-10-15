// A queue that never shifts: items stay put and head marks the front.
class Queue {
  constructor() {
    this.items = [];
    this.head = 0;
  }

  enqueue(item) {
    // add item at the back
  }

  dequeue() {
    // give back the front item and move head on; undefined when empty
  }

  get size() {
    // how many items are waiting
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
