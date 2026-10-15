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

// Loads the board of one stop.
async function loadBoard(stop) {
  const data = await getJSON(`/departures?stop=${stop.id}`);
  return { id: stop.id, name: stop.name, departures: data.departures, problem: "" };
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
  return section;
}

// Draws the whole page from the state.
function render() {
  boards.innerHTML = "";
  for (const board of state.boards) {
    boards.append(boardSection(board));
  }
}

// Loads the stops, then the board of the first stop.
async function start() {
  state.stops = await getJSON("/stops");
  const first = await loadBoard(state.stops[0]);
  state.boards = [first];
  render();
}

start();
