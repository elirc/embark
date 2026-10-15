// Remove repeated numbers from a sorted array, in place.
// Give back how many numbers are left.
function removeDuplicates(sorted) {
  if (sorted.length === 0) {
    return 0;
  }
  let write = 0;
  for (let read = 1; read < sorted.length; read++) {
    if (sorted[read] !== sorted[write - 1]) {
      sorted[write] = sorted[read];
      write++;
    }
  }
  sorted.length = write;
  return write;
}

const scores = [2, 4, 4, 5, 9, 9];
const count = removeDuplicates(scores);
console.log(count, scores);
