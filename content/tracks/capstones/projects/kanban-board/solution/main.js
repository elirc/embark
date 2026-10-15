// Kanban board
// These settings are locked. Build the board below the line.
const COLUMNS = ["todo", "doing", "done"]; // left to right; each is the id of a column on the page
const WIP_LIMIT = 3; // the most cards the "doing" column may hold
const STORAGE_KEY = "kanban-cards"; // the localStorage key for the saved cards
const SAMPLE_CARDS = [
  { id: 1, title: "Sketch the layout", column: "todo" },
  { id: 2, title: "Pick the colours", column: "todo" },
  { id: 3, title: "Write the card markup", column: "doing" },
  { id: 4, title: "Set up the project", column: "done" },
];
// ---- Your code goes below this line. ----

const form = document.querySelector("#add-form");
const titleBox = document.querySelector("#new-title");
const searchBox = document.querySelector("#search");
const undoButton = document.querySelector("#undo");
const message = document.querySelector("#message");
const board = document.querySelector(".board");

const WIP_MESSAGE = "Doing is full. Finish a card before you start another.";

// ---- Pure helpers: they read their arguments and return new values. ----

function nextId(cards) {
  return cards.reduce((highest, card) => Math.max(highest, card.id), 0) + 1;
}

function addCard(cards, title) {
  return [...cards, { id: nextId(cards), title: title.trim(), column: "todo" }];
}

// The column `direction` steps away from the card's column (-1 left, 1 right), or undefined.
function targetColumn(card, direction) {
  return COLUMNS[COLUMNS.indexOf(card.column) + direction];
}

function moveCard(cards, id, direction) {
  const card = cards.find((item) => item.id === id);
  if (card === undefined || targetColumn(card, direction) === undefined) {
    return cards;
  }
  const moved = { ...card, column: targetColumn(card, direction) };
  return [...cards.filter((item) => item.id !== id), moved];
}

function isFull(cards, column) {
  const count = cards.filter((card) => card.column === column).length;
  return column === "doing" && count >= WIP_LIMIT;
}

function deleteCard(cards, id) {
  return cards.filter((card) => card.id !== id);
}

function renameCard(cards, id, title) {
  return cards.map((card) => (card.id === id ? { ...card, title: title.trim() } : card));
}

function matchesFilter(card, filter) {
  return card.title.toLowerCase().includes(filter.trim().toLowerCase());
}

// ---- Saving and loading ----

// The cards in a saved text, or null when the text is missing or is not a list.
function parseCards(text) {
  try {
    const cards = JSON.parse(text);
    return Array.isArray(cards) ? cards : null;
  } catch {
    return null;
  }
}

function loadCards() {
  return parseCards(localStorage.getItem(STORAGE_KEY));
}

function saveCards(cards) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
}

// ---- State ----

let state = {
  cards: loadCards() ?? SAMPLE_CARDS,
  filter: "",
  editing: null,
  message: "",
};

// Earlier versions of state.cards, newest last, for Undo.
const history = [];

// Every change goes through here: apply it, save the cards, draw the page.
function update(changes, remember = true) {
  if (remember && changes.cards !== undefined && changes.cards !== state.cards) {
    history.push(state.cards);
  }
  state = { ...state, ...changes };
  saveCards(state.cards);
  render();
}

// ---- Actions: what the page's controls do ----

function submitNewCard(event) {
  event.preventDefault();
  const text = titleBox.value;
  if (text.trim() === "") {
    update({ message: "Type a title for the new card." });
    return;
  }
  titleBox.value = "";
  update({ cards: addCard(state.cards, text), message: "" });
}

function tryMove(id, direction) {
  const card = state.cards.find((item) => item.id === id);
  const column = targetColumn(card, direction);
  if (column !== undefined && isFull(state.cards, column)) {
    update({ message: WIP_MESSAGE });
    return;
  }
  update({ cards: moveCard(state.cards, id, direction), message: "" });
}

function removeCard(id) {
  update({ cards: deleteCard(state.cards, id), message: "" });
}

function startEditing(id) {
  update({ editing: id, message: "" });
}

function finishEditing(id, text) {
  if (text.trim() === "") {
    update({ editing: null, message: "A card needs a title." });
    return;
  }
  update({ cards: renameCard(state.cards, id, text), editing: null, message: "" });
}

function cancelEditing() {
  update({ editing: null });
}

function undo() {
  if (history.length === 0) {
    update({ message: "Nothing to undo." });
    return;
  }
  update({ cards: history.pop(), editing: null, message: "" }, false);
}

// ---- Drawing: the page is a picture of the state. ----

function makeButton(className, label, description) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.setAttribute("aria-label", description);
  return button;
}

function cardElement(card) {
  const item = document.createElement("li");
  item.className = "card";
  item.dataset.id = card.id;
  item.tabIndex = 0;
  if (state.editing === card.id) {
    const box = document.createElement("input");
    box.className = "edit";
    box.value = card.title;
    box.setAttribute("aria-label", "Card title");
    item.append(box);
  } else {
    const title = document.createElement("span");
    title.className = "title";
    title.textContent = card.title;
    item.append(title);
  }
  const actions = document.createElement("div");
  actions.className = "actions";
  if (targetColumn(card, -1) !== undefined) {
    actions.append(makeButton("left", "←", "Move left"));
  }
  if (targetColumn(card, 1) !== undefined) {
    actions.append(makeButton("right", "→", "Move right"));
  }
  actions.append(makeButton("delete", "✕", "Delete"));
  item.append(actions);
  return item;
}

function render() {
  for (const column of COLUMNS) {
    const section = document.querySelector(`#${column}`);
    const list = section.querySelector(".cards");
    const inColumn = state.cards.filter((card) => card.column === column);
    list.innerHTML = "";
    for (const card of inColumn) {
      if (matchesFilter(card, state.filter)) {
        list.append(cardElement(card));
      }
    }
    const count = section.querySelector(".count");
    count.textContent =
      column === "doing" ? `${inColumn.length} / ${WIP_LIMIT}` : `${inColumn.length}`;
    section.classList.toggle("full", isFull(state.cards, column));
  }
  message.textContent = state.message;
  const box = board.querySelector(".edit");
  if (box !== null) {
    box.focus();
  }
}

// ---- Listeners ----

form.addEventListener("submit", submitNewCard);

// One listener on the board handles the buttons of every card, even cards drawn later.
board.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button === null) {
    return;
  }
  const id = Number(button.closest(".card").dataset.id);
  if (button.classList.contains("left")) {
    tryMove(id, -1);
  } else if (button.classList.contains("right")) {
    tryMove(id, 1);
  } else if (button.classList.contains("delete")) {
    removeCard(id);
  }
});

board.addEventListener("keydown", (event) => {
  if (event.target.matches(".edit")) {
    const editedId = Number(event.target.closest(".card").dataset.id);
    if (event.key === "Enter") {
      finishEditing(editedId, event.target.value);
    } else if (event.key === "Escape") {
      cancelEditing();
    }
    return;
  }
  if (!event.target.matches(".card")) {
    return;
  }
  const id = Number(event.target.dataset.id);
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    tryMove(id, event.key === "ArrowLeft" ? -1 : 1);
    board.querySelector(`.card[data-id="${id}"]`)?.focus();
  } else if (event.key === "Delete") {
    removeCard(id);
  }
});

board.addEventListener("dblclick", (event) => {
  const title = event.target.closest(".title");
  if (title !== null) {
    startEditing(Number(title.closest(".card").dataset.id));
  }
});

searchBox.addEventListener("input", () => {
  update({ filter: searchBox.value });
});

undoButton.addEventListener("click", undo);

render();
