const history = [];
let text = "";

function type(words) {
  history.{{save}}(text); // remember the text before the change
  text += words;
}

function undo() {
  if (history.length === {{empty}}) {
    return; // nothing to undo
  }
  text = history.{{restore}}();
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
