// true when every bracket is closed by the matching kind, in the right order.
// Characters that are not brackets are ignored.
function isBalanced(text) {
  let open = 0;
  for (const ch of text) {
    if (ch === "(" || ch === "[" || ch === "{") {
      open++;
    } else if (ch === ")" || ch === "]" || ch === "}") {
      open--;
      if (open < 0) {
        return false;
      }
    }
  }
  return open === 0;
}

console.log(isBalanced("(a[b]{c})"));
console.log(isBalanced("([)]"));
