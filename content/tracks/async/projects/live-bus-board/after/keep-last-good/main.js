// Live bus board for the town's bus stops
// The page is in index.html and style.css. Lines 1 to 14 are locked.
import { BASE_URL } from "hoist/api";

const TIME_LIMIT_MS = 2000; // how long to wait for one stop before giving up
const REFRESH_MS = 30000; // how often the board updates itself

const boards = document.querySelector("#boards");
const statusLine = document.querySelector("#status");
const refreshButton = document.querySelector("#refresh");
const autoButton = document.querySelector("#auto");
const autoLine = document.querySelector("#auto-line");

// ---- Your code goes below this line. ----

// Everything the page shows comes from this object.
const state = {
  stops: [], // every stop, as { id, name }
  boards: [], // one board per stop, as { id, name, departures, problem }
  loading: false, // true while an update is on its way
  updates: 0, // how many updates have finished
  lastMs: 0, // how long the last update took, in milliseconds
  auto: true, // true while the board updates itself
};

// Makes a <span> with a class and some text.
function span(className, text) {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

// Fetches `path` from the bus service and returns the JSON in its answer.
async function getJSON(path) {
  const response = await fetch(`${BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`The service answered ${response.status}.`);
  }
  return response.json();
}

// Writes how soon a bus leaves, such as "Due" or "7 min".
function dueText(minutes) {
  if (minutes === 0) {
    return "Due";
  }
  return `${minutes} min`;
}

// Makes the list item for one departure.
function departureItem(departure) {
  const item = document.createElement("li");
  item.append(
    span("line", departure.line),
    span("to", departure.to),
    span("due", dueText(departure.inMin)),
  );
  return item;
}

// A promise that rejects after `ms` milliseconds.
function timeout(ms) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      reject(new Error(`No answer after ${ms / 1000} seconds.`));
    }, ms);
  });
}

// Loads the board of one stop, or gives up after TIME_LIMIT_MS.
async function loadBoard(stop) {
  const request = getJSON(`/departures?stop=${stop.id}`);
  const data = await Promise.race([request, timeout(TIME_LIMIT_MS)]);
  return { id: stop.id, name: stop.name, departures: data.departures, problem: "" };
}

// Turns one result from Promise.allSettled into a board for `stop`.
// A stop that fails keeps the departures of its last board.
function boardFrom(result, stop) {
  if (result.status === "fulfilled") {
    return result.value;
  }
  const old = state.boards.find((board) => board.id === stop.id);
  const departures = old === undefined ? [] : old.departures;
  return { id: stop.id, name: stop.name, departures, problem: result.reason.message };
}

// Writes the status line, such as "Update 1 finished in 450 ms.".
function statusText(current) {
  if (current.loading) {
    return "Updating...";
  }
  if (current.updates === 0) {
    return "";
  }
  return `Update ${current.updates} finished in ${current.lastMs} ms.`;
}

// Makes the section that shows one board.
function boardSection(board) {
  const section = document.createElement("section");
  section.className = "board";
  const heading = document.createElement("h2");
  heading.textContent = board.name;
  section.append(heading);
  const list = document.createElement("ul");
  for (const departure of board.departures) {
    list.append(departureItem(departure));
  }
  section.append(list);
  if (board.problem !== "") {
    const problem = document.createElement("p");
    problem.className = "problem";
    if (board.departures.length === 0) {
      section.classList.add("failed");
      problem.textContent = `Not available: ${board.problem}`;
    } else {
      section.classList.add("stale");
      problem.textContent = `Not updated: ${board.problem} These times may be old.`;
    }
    section.append(problem);
  }
  return section;
}

// Draws the whole page from the state.
function render() {
  boards.innerHTML = "";
  for (const board of state.boards) {
    boards.append(boardSection(board));
  }
  statusLine.textContent = statusText(state);
  refreshButton.disabled = state.loading;
  autoButton.textContent = state.auto ? "Pause updates" : "Resume updates";
  autoLine.textContent = state.auto
    ? `Updates every ${REFRESH_MS / 1000} seconds.`
    : "Updates are paused.";
}

// Loads the boards of every stop at the same time, and shows them.
async function refresh() {
  if (state.loading) {
    return;
  }
  state.loading = true;
  render();
  const started = Date.now();
  const results = await Promise.allSettled(state.stops.map((stop) => loadBoard(stop)));
  state.boards = results.map((result, i) => boardFrom(result, state.stops[i]));
  state.lastMs = Date.now() - started;
  state.updates += 1;
  state.loading = false;
  render();
}

// The interval that updates the board, or null while updates are paused.
let autoTimer = null;

// Updates the board every REFRESH_MS.
function startAuto() {
  autoTimer = setInterval(refresh, REFRESH_MS);
  state.auto = true;
}

// Stops the automatic updates.
function stopAuto() {
  clearInterval(autoTimer);
  autoTimer = null;
  state.auto = false;
}

// Loads the stops, then every board, then keeps the board up to date.
async function start() {
  state.stops = await getJSON("/stops");
  await refresh();
  startAuto();
}

refreshButton.addEventListener("click", () => {
  refresh();
});

autoButton.addEventListener("click", () => {
  if (state.auto) {
    stopAuto();
  } else {
    startAuto();
  }
  render();
});

start();
