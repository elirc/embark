// Tide table
// The page is in index.html. Lines 1 to 19 are locked.
import { BASE_URL } from "hoist/api";

const stationSelect = document.querySelector("#station");
const loadButton = document.querySelector("#load");
const statusLine = document.querySelector("#status");
const errorBox = document.querySelector("#error");
const errorText = document.querySelector("#error-text");
const retryButton = document.querySelector("#retry");
const caption = document.querySelector("#caption");
const rows = document.querySelector("#rows");
const otherSelect = document.querySelector("#station-b");
const compareButton = document.querySelector("#compare");
const comparePanels = document.querySelector("#compare-panels");
const compareError = document.querySelector("#compare-error");
const compareTime = document.querySelector("#compare-time");

// ---- Your code goes below this line. ----

// Everything the page shows comes from this object.
const state = {
  table: null, // the tide table on show, or null
  loading: false, // true while tides are on their way
  error: "", // what went wrong, or "" when nothing did
  station: "", // the station asked for last
  pair: [], // the two tables being compared
  pairError: "", // what went wrong with the comparison
  pairMs: 0, // how long the comparison took, in milliseconds
};

// Asks the tide service for `path` and returns the data in its answer.
// When the request fails, throws an Error whose message a person can read.
async function getJSON(path) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`);
  } catch (error) {
    throw new Error("Could not reach the tide service. Check your connection and try again.");
  }
  if (!response.ok) {
    throw new Error(`The tide service answered with status ${response.status}.`);
  }
  return response.json();
}

// Adds one <option> for each station to a drop-down list.
function addOptions(select, stations) {
  for (const station of stations) {
    const option = document.createElement("option");
    option.value = station.id;
    option.textContent = station.name;
    select.append(option);
  }
}

// Fills both station lists.
async function loadStations() {
  const stations = await getJSON("/stations");
  addOptions(stationSelect, stations);
  addOptions(otherSelect, stations);
}

// Makes the table row for one tide.
function tideRow(tide) {
  const row = document.createElement("tr");
  const kind = tide.type === "high" ? "High" : "Low";
  for (const text of [tide.time, kind, `${tide.heightM.toFixed(1)} m`]) {
    const cell = document.createElement("td");
    cell.textContent = text;
    row.append(cell);
  }
  return row;
}

// Makes the panel for one station in the comparison.
function pairPanel(table) {
  const panel = document.createElement("section");
  panel.className = "panel";
  const heading = document.createElement("h3");
  heading.textContent = table.name;
  const grid = document.createElement("table");
  for (const tide of table.tides) {
    grid.append(tideRow(tide));
  }
  panel.append(heading, grid);
  return panel;
}

// The words for the status line.
function statusText(current) {
  if (current.loading) {
    return "Loading tides...";
  }
  if (current.table === null) {
    return "";
  }
  return `${current.table.tides.length} tides on ${current.table.date}`;
}

// Draws the page from state.
function render() {
  rows.innerHTML = "";
  if (state.table === null) {
    caption.textContent = "";
  } else {
    caption.textContent = `Tides at ${state.table.name}`;
    for (const tide of state.table.tides) {
      rows.append(tideRow(tide));
    }
  }
  statusLine.textContent = statusText(state);
  loadButton.disabled = state.loading;
  errorText.textContent = state.error;
  errorBox.hidden = state.error === "";

  comparePanels.innerHTML = "";
  for (const table of state.pair) {
    comparePanels.append(pairPanel(table));
  }
  compareError.textContent = state.pairError;
  if (state.pair.length === 2) {
    compareTime.textContent = `Loaded both stations in ${state.pairMs} ms.`;
  } else {
    compareTime.textContent = "";
  }
}

// Loads the tide table for one station and shows it.
async function loadTides(station) {
  state.station = station;
  state.loading = true;
  state.error = "";
  render();
  try {
    state.table = await getJSON(`/tides?station=${station}`);
  } catch (error) {
    state.table = null;
    state.error = error.message;
  }
  state.loading = false;
  render();
}

// Loads two stations at the same time and resolves with both tables, in order.
function loadPair(first, second) {
  return Promise.all([
    getJSON(`/tides?station=${first}`),
    getJSON(`/tides?station=${second}`),
  ]);
}

// Loads both chosen stations and shows them side by side.
async function compare() {
  const started = Date.now();
  try {
    state.pair = await loadPair(stationSelect.value, otherSelect.value);
    state.pairMs = Date.now() - started;
    state.pairError = "";
  } catch (error) {
    state.pair = [];
    state.pairError = error.message;
  }
  render();
}

loadButton.addEventListener("click", () => {
  loadTides(stationSelect.value);
});

retryButton.addEventListener("click", () => {
  loadTides(state.station);
});

compareButton.addEventListener("click", compare);

// Fills the lists, then shows the first station.
async function start() {
  await loadStations();
  await loadTides(stationSelect.value);
}

start();
