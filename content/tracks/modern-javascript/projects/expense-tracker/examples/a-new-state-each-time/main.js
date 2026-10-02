const before = { books: ["Night Garden"], shelf: "kitchen" };

// Changing in place: "before" itself changes, so nothing can compare old and new.
function addInPlace(state, title) {
  state.books.push(title);
  return state;
}

// A new state each time: copy what changes, keep the rest.
function addCopy(state, title) {
  return { ...state, books: [...state.books, title] };
}

const after = addCopy(before, "Salt and Stone");
console.log(before.books.length, after.books.length, after.shelf);
console.log(before === after, before.books === after.books);

const same = addInPlace(before, "Paper Moons");
console.log(before.books.length, same === before);
