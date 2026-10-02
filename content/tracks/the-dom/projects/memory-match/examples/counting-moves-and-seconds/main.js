const stepButton = document.querySelector("#step");
const stats = document.querySelector("#stats");

const state = {
  steps: 0,
  seconds: 0,
};

let timerId = null;

function render() {
  stats.textContent = `Steps: ${state.steps}. Time: ${state.seconds} s`;
}

function tick() {
  state.seconds += 1;
  render();
}

stepButton.addEventListener("click", () => {
  // Start the clock on the first step only.
  if (timerId === null) {
    timerId = setInterval(tick, 1000);
  }
  state.steps += 1;
  render();
});

render();
