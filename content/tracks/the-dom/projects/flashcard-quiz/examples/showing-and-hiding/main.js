const books = ["The Lighthouse Year", "Maps of the Moon", "Small Rivers"];

const readingSection = document.querySelector("#reading");
const allDoneSection = document.querySelector("#all-done");
const bookText = document.querySelector("#book");
const doneButton = document.querySelector("#done");

const state = {
  index: 0,
  finished: false,
};

function render() {
  // hidden = true hides an element; false shows it again.
  readingSection.hidden = state.finished;
  allDoneSection.hidden = !state.finished;
  bookText.textContent = `Now reading: ${books[state.index]}`;
}

doneButton.addEventListener("click", () => {
  if (state.index === books.length - 1) {
    state.finished = true;
  } else {
    state.index += 1;
  }
  render();
});

render();
