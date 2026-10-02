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
