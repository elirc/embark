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

// Asks the city service for the names that start with `query`.
async function searchCities(query) {
  const url = `${BASE_URL}/cities?q=${encodeURIComponent(query)}`;
  const response = await fetch(url);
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

// Draws the page from state.
function render() {
  resultsList.innerHTML = "";
  for (const name of state.results) {
    resultsList.append(createResult(name));
  }
  sentCount.textContent = state.sent;
}

// Searches for `query` and shows the cities that start with it.
async function search(query) {
  state.sent += 1;
  render();
  const results = await searchCities(query);
  state.query = query;
  state.results = results;
  render();
}

searchBox.addEventListener("input", () => {
  search(searchBox.value.trim());
});

render();
