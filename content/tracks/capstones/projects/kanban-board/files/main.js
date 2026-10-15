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

// A sketch of the state, to start from. It grows with the milestones.
//
//   state = {
//     cards: [...],    // { id, title, column }, in the order they are shown
//     message: "",     // what #message says
//     editing: null,   // the id of the card whose title is being edited
//     filter: "",      // what the search box holds
//   }
//
// The checks call these functions by name, so use these names when a milestone asks for them:
// render, nextId, addCard, moveCard, isFull, deleteCard, renameCard, matchesFilter,
// parseCards, loadCards, saveCards, update
