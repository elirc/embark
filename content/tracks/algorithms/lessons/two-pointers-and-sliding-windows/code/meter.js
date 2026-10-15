// Counts how many times a function reads an item of a list.
// You do not need to change or understand this file.
export function countReads(fn, list, ...args) {
  let reads = 0;
  const watched = new Proxy(list, {
    get(target, key) {
      if (typeof key === "string" && /^\d+$/.test(key)) {
        reads++;
      }
      return target[key];
    },
  });
  fn(watched, ...args);
  return reads;
}
