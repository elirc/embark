const seen = new Map();
seen.set("a", 1);
seen.set("b", 2);
seen.set("a", 3);
console.log(seen.size);
console.log(seen.get("a"));
console.log(seen.get("c") ?? 0);
console.log(seen.has(1));
