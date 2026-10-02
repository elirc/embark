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
