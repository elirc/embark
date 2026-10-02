const clock = document.querySelector("#clock");

const state = {
  secondsLeft: 5,
};

let timerId = null;

function render() {
  clock.textContent = state.secondsLeft === 0 ? "Your tea is ready." : `${state.secondsLeft} s`;
}

function tick() {
  state.secondsLeft -= 1;
  if (state.secondsLeft === 0) {
    clearInterval(timerId);
    console.log("Timer stopped.");
  }
  render();
}

// setInterval calls tick every 1000 milliseconds and returns an id.
timerId = setInterval(tick, 1000);
render();
