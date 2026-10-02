const GOAL = 8;

const countText = document.querySelector("#count");
const drinkButton = document.querySelector("#drink");
const undoButton = document.querySelector("#undo");

const state = {
  glasses: 0,
};

function render() {
  countText.textContent = `${state.glasses} of ${GOAL} glasses`;
  drinkButton.disabled = state.glasses === GOAL;
  undoButton.disabled = state.glasses === 0;
}

// Each handler only changes state, then calls render().
drinkButton.addEventListener("click", () => {
  state.glasses += 1;
  render();
});

undoButton.addEventListener("click", () => {
  state.glasses -= 1;
  render();
});

render();
