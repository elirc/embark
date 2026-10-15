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
  algorithm: "bubble",
  steps: [],
  position: 0,
  current: null,
  comparisons: 0,
  swaps: 0,
  timer: null,
};

function render(state) {
  barsBox.innerHTML = "";
  state.values.forEach((value, index) => {
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.height = `${value * BAR_SCALE}px`;
    const step = state.current;
    if (step !== null && (index === step.i || index === step.j)) {
      bar.classList.add(step.type);
    }
    barsBox.append(bar);
  });
  comparisonsText.textContent = `Comparisons: ${state.comparisons}`;
  swapsText.textContent = `Swaps: ${state.swaps}`;
}

function swap(values, i, j) {
  [values[i], values[j]] = [values[j], values[i]];
}

function bubbleSort(values, onStep = () => {}) {
  for (let end = values.length - 1; end > 0; end--) {
    let swapped = false;
    for (let i = 0; i < end; i++) {
      onStep("compare", i, i + 1);
      if (values[i] > values[i + 1]) {
        swap(values, i, i + 1);
        onStep("swap", i, i + 1);
        swapped = true;
      }
    }
    if (!swapped) {
      break;
    }
  }
  return values;
}

function selectionSort(values, onStep = () => {}) {
  for (let start = 0; start < values.length - 1; start++) {
    let smallest = start;
    for (let i = start + 1; i < values.length; i++) {
      onStep("compare", smallest, i);
      if (values[i] < values[smallest]) {
        smallest = i;
      }
    }
    if (smallest !== start) {
      swap(values, start, smallest);
      onStep("swap", start, smallest);
    }
  }
  return values;
}

function insertionSort(values, onStep = () => {}) {
  for (let next = 1; next < values.length; next++) {
    let i = next;
    while (i > 0) {
      onStep("compare", i - 1, i);
      if (values[i - 1] <= values[i]) {
        break;
      }
      swap(values, i - 1, i);
      onStep("swap", i - 1, i);
      i--;
    }
  }
  return values;
}

const SORTS = {
  bubble: { name: "Bubble sort", sort: bubbleSort, stable: true },
  selection: { name: "Selection sort", sort: selectionSort, stable: false },
  insertion: { name: "Insertion sort", sort: insertionSort, stable: true },
};

function recordSteps(sort, values) {
  const work = [...values];
  const steps = [];
  sort(work, (type, i, j) => {
    steps.push({ type, i, j, values: [...work] });
  });
  return steps;
}

function stopPlaying() {
  clearInterval(state.timer);
  state.timer = null;
}

function showNextStep() {
  const step = state.steps[state.position];
  state.position += 1;
  state.values = step.values;
  state.current = step;
  if (step.type === "compare") {
    state.comparisons += 1;
  } else {
    state.swaps += 1;
  }
  if (state.position === state.steps.length) {
    stopPlaying();
    state.current = null;
    const choice = SORTS[state.algorithm];
    const stability = choice.stable ? "stable" : "not stable";
    statusLine.textContent = `${choice.name} finished in ${state.steps.length} steps. It is ${stability}.`;
  }
  render(state);
}

function play() {
  clearInterval(state.timer);
  state.timer = setInterval(showNextStep, Number(speedSelect.value));
}

sortButton.addEventListener("click", () => {
  state.algorithm = algorithmSelect.value;
  const choice = SORTS[state.algorithm];
  state.steps = recordSteps(choice.sort, state.values);
  state.position = 0;
  state.current = null;
  state.comparisons = 0;
  state.swaps = 0;
  statusLine.textContent = `${state.steps.length} steps recorded.`;
  render(state);
  play();
});

speedSelect.addEventListener("change", () => {
  if (state.timer !== null) {
    play();
  }
});

newBarsButton.addEventListener("click", () => {
  stopPlaying();
  state.values = randomValues(COUNT);
  state.steps = [];
  state.position = 0;
  state.current = null;
  state.comparisons = 0;
  state.swaps = 0;
  statusLine.textContent = "New bars are ready. Press Sort to start.";
  render(state);
});

render(state);
