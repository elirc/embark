// main.js: connects the page to your modules. Lines 1 and 2 are locked.
// The board shows the trains due from its own clock time, `now`, which starts at 09:00.
import { SERVICES } from "./services.js";
import { toMinutes, formatClock, departures } from "./times.js";
import { renderBoard } from "./board.js";

const clock = document.querySelector("#clock");
const board = document.querySelector("#board");
const destinationSelect = document.querySelector("#destination");
const moreButton = document.querySelector("#more");

// The board's time, in minutes after midnight.
let now = toMinutes("09:00");

// The departures the board shows. Later steps choose them better.
function shownDepartures() {
  return [...departures(SERVICES[0])];
}

function draw() {
  clock.textContent = formatClock(now);
  renderBoard(board, shownDepartures(), now);
}

draw();
