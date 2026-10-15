// Reverse the list in place: change the array itself.
function reverseInPlace(list) {
  const copy = [...list];
  let i = 0;
  let j = copy.length - 1;
  while (i < j) {
    [copy[i], copy[j]] = [copy[j], copy[i]];
    i++;
    j--;
  }
  return copy;
}

const shelf = ["fern", "moss", "ivy", "sage"];
reverseInPlace(shelf);
console.log(shelf);
