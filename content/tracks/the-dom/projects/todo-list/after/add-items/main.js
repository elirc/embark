// To-do list
// The page is in index.html. Lines 1 to 13 are locked.
const STORAGE_KEY = "hoist-todo-items";

const form = document.querySelector("#add-form");
const input = document.querySelector("#new-item");
const errorLine = document.querySelector("#error");
const filterBar = document.querySelector("#filters");
const list = document.querySelector("#list");
const countLine = document.querySelector("#count");
const clearButton = document.querySelector("#clear-done");

// ---- Your code goes below this line. ----

// Everything the page shows comes from this object.
const state = {
  items: [
    { text: "Water the plants", done: false },
    { text: "Return library books", done: true },
  ],
  filter: "all",
};

// Makes the list item for one to-do.
function createItem(item) {
  const li = document.createElement("li");
  const text = document.createElement("span");
  text.className = "text";
  text.textContent = item.text;
  li.append(text);
  return li;
}

// Draws the page from state.
function render() {
  list.innerHTML = "";
  for (const item of state.items) {
    list.append(createItem(item));
  }
}

// Adds the typed to-do when the form is submitted.
function addItem(event) {
  event.preventDefault();
  const text = input.value.trim();
  if (text === "") {
    errorLine.textContent = "Type a to-do first.";
    return;
  }
  errorLine.textContent = "";
  state.items.push({ text: text, done: false });
  input.value = "";
  render();
}

form.addEventListener("submit", addItem);

render();
