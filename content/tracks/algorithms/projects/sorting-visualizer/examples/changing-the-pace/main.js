const speedSelect = document.querySelector("#speed");
const countText = document.querySelector("#count");

let count = 0;
let timer = null;

function tick() {
  count += 1;
  countText.textContent = `Ticks: ${count}`;
  if (count === 100) {
    clearInterval(timer);
    timer = null;
    countText.textContent += " (finished)";
  }
}

// One place starts the interval, and it always clears the old one first.
function start() {
  clearInterval(timer);
  timer = setInterval(tick, Number(speedSelect.value));
}

speedSelect.addEventListener("change", () => {
  if (timer !== null) {
    start();
  }
});

start();
