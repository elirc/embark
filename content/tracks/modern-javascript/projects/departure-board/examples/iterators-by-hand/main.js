// Any object with a [Symbol.iterator] method works with for...of and spread.
class Countdown {
  constructor(from) {
    this.from = from;
  }

  *[Symbol.iterator]() {
    for (let n = this.from; n > 0; n -= 1) {
      yield n;
    }
  }
}

const launch = new Countdown(3);
console.log([...launch], [...launch]);

// The iterator by hand: next() gives { value, done }, one item at a time.
const iterator = launch[Symbol.iterator]();
console.log(iterator.next(), iterator.next());

// Merging two sorted lists by looking at the front item of each.
// Each list keeps its own iterator, so it remembers how far it has got.
function* merge(left, right) {
  const a = left[Symbol.iterator]();
  const b = right[Symbol.iterator]();
  let headA = a.next();
  let headB = b.next();
  while (!headA.done || !headB.done) {
    if (headB.done || (!headA.done && headA.value <= headB.value)) {
      yield headA.value;
      headA = a.next();
    } else {
      yield headB.value;
      headB = b.next();
    }
  }
}

console.log([...merge([1, 4, 9], [2, 3, 10, 11])]);
