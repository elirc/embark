const display = document.querySelector("#display");
const startButton = document.querySelector("#start");
const stopButton = document.querySelector("#stop");

let secondsLeft = 15;
let timer = null; // the interval's id while it runs, or null

function show() {
  display.textContent = `${secondsLeft} s`;
}

function tick() {
  secondsLeft -= 1;
  if (secondsLeft === 0) {
    clearInterval(timer);
    timer = null;
    display.textContent = "Time is up";
    return;
  }
  show();
}

startButton.addEventListener("click", () => {
  if (timer !== null) {
    console.log("Already running, so no second interval.");
    return;
  }
  timer = setInterval(tick, 1000);
});

stopButton.addEventListener("click", () => {
  clearInterval(timer);
  timer = null;
});

show();

// Pieces for writing 75 seconds as 1:15.
console.log(Math.floor(75 / 60), 75 % 60);
console.log(String(5).padStart(2, "0"), String(15).padStart(2, "0"));
