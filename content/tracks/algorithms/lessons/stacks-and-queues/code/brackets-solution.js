// true when every bracket is closed by the matching kind, in the right order.
// Characters that are not brackets are ignored.
function isBalanced(text) {
  const openerOf = { ")": "(", "]": "[", "}": "{" };
  const stack = [];
  for (const ch of text) {
    if (ch === "(" || ch === "[" || ch === "{") {
      stack.push(ch);
    } else if (ch in openerOf) {
      if (stack.pop() !== openerOf[ch]) {
        return false;
      }
    }
  }
  return stack.length === 0;
}

console.log(isBalanced("(a[b]{c})"));
console.log(isBalanced("([)]"));
