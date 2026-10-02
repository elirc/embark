const statusText = document.querySelector("#status");
const tapButton = document.querySelector("#tap");
const againButton = document.querySelector("#again");

const state = {
  taps: 0,
  secondsLeft: 5,
  over: false,
};

let timerId = null;

function render() {
  statusText.textContent = state.over
    ? `Time is up: ${state.taps} taps.`
    : `${state.taps} taps, ${state.secondsLeft} s left`;
  tapButton.disabled = state.over;
  againButton.hidden = !state.over;
}

function tick() {
  state.secondsLeft -= 1;
  if (state.secondsLeft === 0) {
    state.over = true;
    clearInterval(timerId);
  }
  render();
}

// One function sets up a fresh round: at the start and on "Again".
function startRound() {
  state.taps = 0;
  state.secondsLeft = 5;
  state.over = false;
  timerId = setInterval(tick, 1000);
  render();
}

tapButton.addEventListener("click", () => {
  state.taps += 1;
  render();
});
againButton.addEventListener("click", startRound);

startRound();
