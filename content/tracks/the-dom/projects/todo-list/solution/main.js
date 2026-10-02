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
  items: [],
  filter: "all",
};

// Stores a list of to-dos as JSON text.
function saveItems(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

// Reads the saved list back, or an empty list when nothing is saved yet.
function loadItems() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) {
    return [];
  }
  return JSON.parse(saved);
}

// Makes the list item for one to-do. index is its place in state.items.
function createItem(item, index) {
  const li = document.createElement("li");
  li.dataset.index = index;
  li.classList.toggle("done", item.done);

  const box = document.createElement("input");
  box.type = "checkbox";
  box.className = "toggle";
  box.checked = item.done;
  box.setAttribute("aria-label", `Done: ${item.text}`);

  const text = document.createElement("span");
  text.className = "text";
  text.textContent = item.text;

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "delete";
  remove.textContent = "Delete";

  li.append(box, text, remove);
  return li;
}

// The words for how many to-dos are left, such as "1 item left".
function countText(n) {
  if (n === 1) {
    return "1 item left";
  }
  return `${n} items left`;
}

// The to-dos the current filter lets through.
function visibleItems() {
  if (state.filter === "active") {
    return state.items.filter((item) => !item.done);
  }
  if (state.filter === "done") {
    return state.items.filter((item) => item.done);
  }
  return state.items;
}

// Draws the page from state, and saves the list.
function render() {
  saveItems(state.items);
  list.innerHTML = "";
  for (const item of visibleItems()) {
    const index = state.items.indexOf(item);
    list.append(createItem(item, index));
  }
  const left = state.items.filter((item) => !item.done).length;
  countLine.textContent = countText(left);
  for (const button of filterBar.querySelectorAll("button")) {
    button.classList.toggle("active", button.dataset.filter === state.filter);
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

// One listener for every to-do: ticks or deletes the one that was clicked.
function handleListClick(event) {
  const li = event.target.closest("li");
  if (li === null) {
    return;
  }
  const index = Number(li.dataset.index);
  if (event.target.matches(".toggle")) {
    state.items[index].done = !state.items[index].done;
    render();
  } else if (event.target.matches(".delete")) {
    state.items.splice(index, 1);
    render();
  }
}

// Shows only the to-dos that match the clicked filter button.
function handleFilterClick(event) {
  const button = event.target.closest("button");
  if (button === null) {
    return;
  }
  state.filter = button.dataset.filter;
  render();
}

// Removes every to-do that is done.
function clearDone() {
  state.items = state.items.filter((item) => !item.done);
  render();
}

form.addEventListener("submit", addItem);
list.addEventListener("click", handleListClick);
filterBar.addEventListener("click", handleFilterClick);
clearButton.addEventListener("click", clearDone);

// Loads the saved list and draws the page for the first time.
function start() {
  state.items = loadItems();
  render();
}

start();
