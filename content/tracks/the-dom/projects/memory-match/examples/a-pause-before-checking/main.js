const saveButton = document.querySelector("#save");
const note = document.querySelector("#note");

const state = {
  saving: false,
  saves: 0,
};

function render() {
  note.textContent = state.saving ? "Saved!" : `Saved ${state.saves} times so far.`;
}

function finishSaving() {
  state.saving = false;
  render();
}

saveButton.addEventListener("click", () => {
  // While the message shows, extra clicks are ignored.
  if (state.saving) {
    console.log("Ignored: still showing the last save.");
    return;
  }
  state.saving = true;
  state.saves += 1;
  setTimeout(finishSaving, 1500);
  render();
});

render();
