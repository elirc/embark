// Reverse the list in place: change the array itself.
function reverseInPlace(list) {
  let i = 0;
  let j = list.length - 1;
  while (i < j) {
    list[i] = list[j];
    list[j] = list[i];
    i++;
    j--;
  }
  return list;
}

const shelf = ["fern", "moss", "ivy", "sage"];
reverseInPlace(shelf);
console.log(shelf);
