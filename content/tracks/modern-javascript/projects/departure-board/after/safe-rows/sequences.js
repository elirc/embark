// sequences.js: small tools that work with any iterable, one item at a time.

// Yields the departures that leave at `time` or later.
export function* startingAt(time, departures) {
  for (const departure of departures) {
    if (departure.time >= time) {
      yield departure;
    }
  }
}

// The first `count` items of any iterable, as an array. Stops asking once it has them.
export function take(count, items) {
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

// Yields the departures going to `destination`, or every departure for "all".
export function* goingTo(destination, departures) {
  for (const departure of departures) {
    if (destination === "all" || departure.to === destination) {
      yield departure;
    }
  }
}
