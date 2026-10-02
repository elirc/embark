// City finder
// The page is in index.html. Lines 1 to 12 are locked.
import { BASE_URL } from "hoist/api";

const searchBox = document.querySelector("#search");
const statusLine = document.querySelector("#status");
const resultsList = document.querySelector("#results");
const pickedLine = document.querySelector("#picked");
const sentCount = document.querySelector("#sent");
const cancelledCount = document.querySelector("#cancelled");

// ---- Your code goes below this line. ----

// Everything the page shows comes from this object.
const state = {
  query: "", // the search the results belong to
  results: [], // the city names on show
  active: -1, // the index of the highlighted result, or -1 for none
  picked: "", // the city chosen last
  sent: 0, // how many requests have been sent
  cancelled: 0, // how many requests were cancelled
};

let latestSearch = 0; // the number of the newest search
let controller = null; // cancels the request on its way, if any

// Asks the city service for the names that start with `query`.
// `signal` lets the caller cancel the request.
async function searchCities(query, signal) {
  const url = `${BASE_URL}/cities?q=${encodeURIComponent(query)}`;
  const response = await fetch(url, { signal: signal });
  if (!response.ok) {
    throw new Error(`The city service answered with status ${response.status}.`);
  }
  return response.json();
}

// Makes the list item for one city.
function createResult(name) {
  const li = document.createElement("li");
  li.textContent = name;
  return li;
}

// The words for the status line.
function statusText(query, count) {
  if (query === "") {
    return "Type the start of a city name.";
  }
  return "";
}

// Draws the page from state.
function render() {
  resultsList.innerHTML = "";
  for (const name of state.results) {
    resultsList.append(createResult(name));
  }
  statusLine.textContent = statusText(state.query, state.results.length);
  sentCount.textContent = state.sent;
  cancelledCount.textContent = state.cancelled;
}

// Searches for `query` and shows the cities that start with it.
async function search(query) {
  latestSearch += 1;
  const searchNumber = latestSearch;
  if (controller !== null) {
    controller.abort();
    controller = null;
  }
  if (query === "") {
    state.query = "";
    state.results = [];
    render();
    return;
  }
  controller = new AbortController();
  state.sent += 1;
  render();
  try {
    const results = await searchCities(query, controller.signal);
    if (searchNumber === latestSearch) {
      state.query = query;
      state.results = results;
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      throw error;
    }
    state.cancelled += 1;
  }
  render();
}

// Returns a function that waits until it has not been called for `ms` milliseconds,
// then calls `fn` with the last value it was given.
function debounce(fn, ms) {
  let timer = null;
  return (value) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      fn(value);
    }, ms);
  };
}

const searchSoon = debounce(search, 300);

searchBox.addEventListener("input", () => {
  searchSoon(searchBox.value.trim());
});

render();
