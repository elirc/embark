// Typing trainer: main.js connects the page, the keyboard and the clock.
// Lines 1 and 2 are locked. Everything below is yours to change.
import { PASSAGES, PUNCTUATED } from "./passages.js";
import { accuracy, addScore, diffChars, pickPassage, wpm } from "./stats.js";

const passageBox = document.querySelector("#passage");
const timerText = document.querySelector("#timer");
const wpmText = document.querySelector("#wpm");
const accuracyText = document.querySelector("#accuracy");
const punctuationBox = document.querySelector("#punctuation");
const restartButton = document.querySelector("#restart");
const results = document.querySelector("#results");
const resultWpm = document.querySelector("#result-wpm");
const resultAccuracy = document.querySelector("#result-accuracy");
const resultErrors = document.querySelector("#result-errors");
const bestList = document.querySelector("#best");

const SECONDS = 60; // the length of one run
const BEST_KEY = "hoist-typing-best"; // where the best scores are saved

// The state sketch. The checks read these names, so keep them.
let state = {
  passage: pickPassage(PASSAGES, Math.random(), ""), // the text to type
  typed: "", // what has been typed so far
  correct: 0, // key presses that matched the passage
  errors: 0, // key presses that did not
  secondsLeft: SECONDS, // the countdown
  finished: false, // true once the run is over
  punctuation: false, // true when passages come from PUNCTUATED
  best: loadBest(), // the best scores, best first
};

// The id of the running clock, or null while it is stopped.
let timerId = null;

// Draws the whole page from `state`.
function render() {
  passageBox.innerHTML = "";
  const marks = diffChars(state.passage, state.typed);
  state.passage.split("").forEach((char, i) => {
    const span = document.createElement("span");
    span.textContent = char;
    if (marks[i] !== "pending") {
      span.className = marks[i];
    }
    if (i === state.typed.length) {
      span.classList.add("current");
    }
    passageBox.append(span);
  });
  timerText.textContent = state.secondsLeft;
  wpmText.textContent = wpm(state.correct, SECONDS - state.secondsLeft);
  accuracyText.textContent = `${accuracy(state.correct, state.errors)}%`;
  results.hidden = !state.finished;
  resultWpm.textContent = wpm(state.correct, SECONDS - state.secondsLeft);
  resultAccuracy.textContent = `${accuracy(state.correct, state.errors)}%`;
  resultErrors.textContent = state.errors;
  bestList.innerHTML = "";
  for (const score of state.best) {
    const item = document.createElement("li");
    item.textContent = `${score.wpm} WPM, ${score.accuracy}%`;
    bestList.append(item);
  }
}

// Handles one key press anywhere on the page.
function handleKey(event) {
  if (event.key === "Escape") {
    restart();
    return;
  }
  if (event.target.matches("input, button")) {
    return;
  }
  if (state.finished) {
    return;
  }
  if (event.key === "Backspace") {
    state.typed = state.typed.slice(0, -1);
    render();
    return;
  }
  if (event.key.length !== 1 || state.typed.length >= state.passage.length) {
    return;
  }
  event.preventDefault();
  if (timerId === null) {
    timerId = setInterval(tick, 1000);
  }
  if (event.key === state.passage[state.typed.length]) {
    state.correct += 1;
  } else {
    state.errors += 1;
  }
  state.typed += event.key;
  if (state.typed === state.passage) {
    finish();
  }
  render();
}

// Called once a second while the clock runs.
function tick() {
  state.secondsLeft -= 1;
  if (state.secondsLeft === 0) {
    finish();
  }
  render();
}

// Ends the run: stops the clock and shows the results.
function finish() {
  clearInterval(timerId);
  state.finished = true;
  const score = {
    wpm: wpm(state.correct, SECONDS - state.secondsLeft),
    accuracy: accuracy(state.correct, state.errors),
  };
  state.best = addScore(state.best, score);
  saveBest(state.best);
}

// Starts again with a new passage.
function restart() {
  clearInterval(timerId);
  timerId = null;
  const list = state.punctuation ? PUNCTUATED : PASSAGES;
  state.passage = pickPassage(list, Math.random(), state.passage);
  state.typed = "";
  state.correct = 0;
  state.errors = 0;
  state.secondsLeft = SECONDS;
  state.finished = false;
  render();
  passageBox.focus();
}

function loadBest() {
  const saved = localStorage.getItem(BEST_KEY);
  return saved === null ? [] : JSON.parse(saved);
}

function saveBest(scores) {
  localStorage.setItem(BEST_KEY, JSON.stringify(scores));
}

document.addEventListener("keydown", handleKey);
restartButton.addEventListener("click", restart);
punctuationBox.addEventListener("change", () => {
  state.punctuation = punctuationBox.checked;
  restart();
});

render();
