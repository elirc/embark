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
