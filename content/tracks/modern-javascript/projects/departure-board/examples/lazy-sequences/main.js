// Every number from `start` up, for ever. Safe, because yield pauses after each one.
function* countFrom(start) {
  for (let n = start; ; n += 1) {
    console.log("  made", n);
    yield n;
  }
}

// Keeps only the items that pass a test, one at a time.
function* onlyEven(numbers) {
  for (const n of numbers) {
    if (n % 2 === 0) {
      yield n;
    }
  }
}

// The first `count` items of any iterable. break stops asking for more.
function take(count, items) {
  const taken = [];
  if (count <= 0) {
    return taken;
  }
  for (const item of items) {
    taken.push(item);
    if (taken.length === count) {
      break;
    }
  }
  return taken;
}

// Only six numbers are ever made, though countFrom never ends.
console.log(take(3, onlyEven(countFrom(5))));

// take works on any iterable: arrays, strings and Sets too.
console.log(take(2, ["a", "b", "c"]), take(4, "hi"), take(1, new Set([7, 8])));
