// A lighthouse flashes every 12 seconds, from 0 up to a minute.
function* flashes(every, until) {
  console.log("  (the generator starts running)");
  for (let second = 0; second <= until; second += every) {
    yield second;
  }
  console.log("  (the generator has finished)");
}

const lighthouse = flashes(12, 60);
console.log("Nothing has run yet.");

console.log(lighthouse.next());
console.log(lighthouse.next());

// for...of keeps calling next() until done is true. It carries on where next() stopped.
for (const second of lighthouse) {
  console.log("flash at", second);
}

// A finished generator stays finished. A new call gives a fresh one.
console.log([...lighthouse]);
console.log([...flashes(20, 60)]);
