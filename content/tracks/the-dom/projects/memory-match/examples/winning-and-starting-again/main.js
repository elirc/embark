const LAMP_COUNT = 4;

const lampsBox = document.querySelector("#lamps");
const donePanel = document.querySelector("#done");
const doneText = document.querySelector("#done-text");
const againButton = document.querySelector("#again");

const state = {
  lit: [],
  clicks: 0,
};

function render() {
  lampsBox.innerHTML = "";
  for (let i = 0; i < LAMP_COUNT; i++) {
    const lamp = document.createElement("button");
    lamp.type = "button";
    lamp.className = "lamp";
    lamp.dataset.index = i;
    if (state.lit.includes(i)) {
      lamp.classList.add("lit");
    }
    lampsBox.append(lamp);
  }
  // The game is won when every lamp is lit.
  donePanel.hidden = state.lit.length < LAMP_COUNT;
  doneText.textContent = `All lamps lit in ${state.clicks} clicks.`;
}

lampsBox.addEventListener("click", (event) => {
  const lamp = event.target.closest(".lamp");
  if (lamp === null) {
    return;
  }
  state.clicks += 1;
  const index = Number(lamp.dataset.index);
  if (!state.lit.includes(index)) {
    state.lit.push(index);
  }
  render();
});

function startGame() {
  state.lit = [];
  state.clicks = 0;
  render();
}

againButton.addEventListener("click", startGame);

render();
