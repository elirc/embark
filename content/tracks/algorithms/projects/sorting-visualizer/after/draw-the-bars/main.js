// Sorting visualizer: watch three sorting algorithms work, one step at a time.
// Every bar is one number: the taller the bar, the bigger the number.
const COUNT = 12; // how many bars
const MAX_VALUE = 50; // the biggest number a bar can show
const BAR_SCALE = 6; // pixels of bar height for each 1 of value

const barsBox = document.querySelector("#bars");
const algorithmSelect = document.querySelector("#algorithm");
const speedSelect = document.querySelector("#speed");
const newBarsButton = document.querySelector("#new-bars");
const sortButton = document.querySelector("#sort");
const comparisonsText = document.querySelector("#comparisons");
const swapsText = document.querySelector("#swaps");
const statusLine = document.querySelector("#status");

// ---- Your code goes below this line. ----
const state = {
  values: [30, 12, 45, 8, 22, 37, 15, 41, 5, 27, 19, 33],
};

function render(state) {
  barsBox.innerHTML = "";
  state.values.forEach((value) => {
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.height = `${value * BAR_SCALE}px`;
    barsBox.append(bar);
  });
}

render(state);
