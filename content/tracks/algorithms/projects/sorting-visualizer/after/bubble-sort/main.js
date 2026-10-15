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
function randomValues(count) {
  const values = [];
  for (let n = 0; n < count; n++) {
    values.push(1 + Math.floor(Math.random() * MAX_VALUE));
  }
  return values;
}

const state = {
  values: randomValues(COUNT),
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

function swap(values, i, j) {
  [values[i], values[j]] = [values[j], values[i]];
}

function bubbleSort(values) {
  for (let end = values.length - 1; end > 0; end--) {
    for (let i = 0; i < end; i++) {
      if (values[i] > values[i + 1]) {
        swap(values, i, i + 1);
      }
    }
  }
  return values;
}

sortButton.addEventListener("click", () => {
  bubbleSort(state.values);
  render(state);
});

newBarsButton.addEventListener("click", () => {
  state.values = randomValues(COUNT);
  render(state);
});

render(state);
