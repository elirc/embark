const history = [];
let text = "";

function type(words) {
  history.push(text); // remember the text before the change
  text += words;
}

function undo() {
  if (history.length === 0) {
    return; // nothing to undo
  }
  text = history.shift();
}

type("Hello");
type(", world");
type("!");
console.log(text);
undo();
console.log(text);
undo();
undo();
console.log(`[${text}]`);
undo();
console.log(`[${text}]`);
