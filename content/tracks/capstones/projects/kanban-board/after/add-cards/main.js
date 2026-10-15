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
const message = document.querySelector("#message");

// ---- Pure helpers: they read their arguments and return new values. ----

function nextId(cards) {
  return cards.reduce((highest, card) => Math.max(highest, card.id), 0) + 1;
}

function addCard(cards, title) {
  return [...cards, { id: nextId(cards), title: title.trim(), column: "todo" }];
}

// ---- State ----

const state = {
  cards: SAMPLE_CARDS,
  message: "",
};

// ---- Actions: what the page's controls do ----

function submitNewCard(event) {
  event.preventDefault();
  const text = titleBox.value;
  if (text.trim() === "") {
    state.message = "Type a title for the new card.";
    render();
    return;
  }
  titleBox.value = "";
  state.cards = addCard(state.cards, text);
  state.message = "";
  render();
}

// ---- Drawing: the page is a picture of the state. ----

function cardElement(card) {
  const item = document.createElement("li");
  item.className = "card";
  item.dataset.id = card.id;
  const title = document.createElement("span");
  title.className = "title";
  title.textContent = card.title;
  item.append(title);
  return item;
}

function render() {
  for (const column of COLUMNS) {
    const section = document.querySelector(`#${column}`);
    const list = section.querySelector(".cards");
    const inColumn = state.cards.filter((card) => card.column === column);
    list.innerHTML = "";
    for (const card of inColumn) {
      list.append(cardElement(card));
    }
    const count = section.querySelector(".count");
    count.textContent =
      column === "doing" ? `${inColumn.length} / ${WIP_LIMIT}` : `${inColumn.length}`;
  }
  message.textContent = state.message;
}

// ---- Listeners ----

form.addEventListener("submit", submitNewCard);

render();
