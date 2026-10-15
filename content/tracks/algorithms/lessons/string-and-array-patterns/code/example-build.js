// Array.from makes an array of a given length.
// The function gets (item, index) and gives back each item.
const squares = Array.from({ length: 5 }, (_, i) => i * i);
console.log(squares.join(" "));

const dashes = Array.from({ length: 6 }, () => "-");
console.log(dashes.join(""));

// Build the answer in an array, then join it once at the end.
function reverseText(text) {
  const out = [];
  for (let i = text.length - 1; i >= 0; i--) {
    out.push(text[i]);
  }
  return out.join("");
}

console.log(reverseText("stressed"));
console.log(["oak", "elm", "ash"].join(", "));
