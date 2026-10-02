const list = document.querySelector("#words");

const typed = "sta";
const words = ["Stairs", "Starling", "Station"];

for (const word of words) {
  const li = document.createElement("li");
  const mark = document.createElement("mark");
  mark.textContent = word.slice(0, typed.length);
  li.append(mark, word.slice(typed.length));
  list.append(li);
  console.log(`<mark>${mark.textContent}</mark>${word.slice(typed.length)}`);
}

console.log("The list item still reads", list.children[0].textContent);
