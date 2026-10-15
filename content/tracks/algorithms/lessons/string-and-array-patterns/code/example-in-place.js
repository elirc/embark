// Reverse in place: swap the two ends, then move both indexes inwards.
const shelf = ["A", "B", "C", "D", "E"];
let i = 0;
let j = shelf.length - 1;
while (i < j) {
  [shelf[i], shelf[j]] = [shelf[j], shelf[i]];
  i++;
  j--;
}
console.log(shelf.join(" "));

// Rotate right by k: the last k items move to the front.
function rotateRight(list, k) {
  if (list.length === 0) return [];
  const shift = k % list.length;
  const cut = list.length - shift;
  return [...list.slice(cut), ...list.slice(0, cut)];
}

console.log(rotateRight([1, 2, 3, 4, 5], 2).join(" "));
console.log(rotateRight([1, 2, 3, 4, 5], 7).join(" "));
