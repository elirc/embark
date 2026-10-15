// Seat picker for Riverside Hall
// The page is in index.html and style.css. Lines 1 to 23 are locked.
const ROWS = ["A", "B", "C", "D", "E"];
const SEATS_PER_ROW = 8;
const PRICES = { A: 14, B: 14, C: 11, D: 11, E: 8 }; // dollars for one seat, by row
const MAX_SEATS = 6; // the most seats one booking can hold
const HOLD_SECONDS = 120; // how long your picked seats are kept for you
const STORAGE_KEY = "hoist-seat-picker-taken";
const BOOKED_EARLIER = ["A4", "A5", "C2", "C3", "C4", "E8"]; // sold before the page opened

const seatMap = document.querySelector("#seat-map");
const mapMessage = document.querySelector("#map-message");
const summary = document.querySelector("#summary");
const totalLine = document.querySelector("#total");
const holdLine = document.querySelector("#hold");
const clearButton = document.querySelector("#clear");
const form = document.querySelector("#booking-form");
const nameInput = document.querySelector("#name");
const emailInput = document.querySelector("#email");
const formError = document.querySelector("#form-error");
const confirmation = document.querySelector("#confirmation");

// ---- Your code goes below this line. ----

// Everything the page shows comes from this object.
const state = {
  taken: [...BOOKED_EARLIER], // seats nobody can pick
  selected: [], // the seats you have picked, such as "B3", in the order you picked them
  secondsLeft: 0, // how long your seats are still held for you
  message: "", // a note under the seat map, or "" for none
};

// The price of one seat, from its row letter.
function seatPrice(id) {
  return PRICES[id[0]];
}

// The price of a list of seats.
function totalPrice(seats) {
  return seats.reduce((sum, id) => sum + seatPrice(id), 0);
}

// Describes the picked seats in seat order, such as "2 seats: A2, C5".
function summaryText(seats) {
  if (seats.length === 0) {
    return "No seats picked yet.";
  }
  const inOrder = [...seats].sort();
  const word = seats.length === 1 ? "seat" : "seats";
  return `${seats.length} ${word}: ${inOrder.join(", ")}`;
}

// Writes a number of seconds as minutes and seconds, such as 1:05.
function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${rest}`;
}

// Says what is wrong with a booking, or returns "" when nothing is.
function bookingProblem(name, email, seats) {
  if (seats.length === 0) {
    return "Pick at least one seat first.";
  }
  if (name.trim() === "") {
    return "Please enter your name.";
  }
  if (!email.includes("@")) {
    return "Please enter an email address with an @ in it.";
  }
  return "";
}

// Makes the button for one seat, such as B3.
function createSeat(id, number) {
  const seat = document.createElement("button");
  seat.type = "button";
  seat.className = "seat";
  seat.textContent = number;
  seat.dataset.seat = id;
  seat.setAttribute("aria-label", `Seat ${id}`);
  if (state.taken.includes(id)) {
    seat.classList.add("taken");
    seat.disabled = true;
  }
  const picked = state.selected.includes(id);
  seat.classList.toggle("selected", picked);
  seat.setAttribute("aria-pressed", String(picked));
  return seat;
}

// Draws every row of seats from the state.
function renderMap() {
  seatMap.innerHTML = "";
  for (const row of ROWS) {
    const line = document.createElement("div");
    line.className = "row";
    const label = document.createElement("span");
    label.className = "row-label";
    label.textContent = row;
    line.append(label);
    for (let number = 1; number <= SEATS_PER_ROW; number++) {
      line.append(createSeat(`${row}${number}`, number));
    }
    seatMap.append(line);
  }
}

// Draws the whole page from the state.
function render() {
  renderMap();
  mapMessage.textContent = state.message;
  summary.textContent = summaryText(state.selected);
  totalLine.textContent = `Total: $${totalPrice(state.selected)}`;
  if (state.selected.length === 0) {
    holdLine.textContent = "";
  } else {
    holdLine.textContent = `Seats held for ${formatTime(state.secondsLeft)}`;
  }
}

// Picks a free seat, or puts back a seat you picked.
function toggleSeat(id) {
  if (state.taken.includes(id)) {
    return;
  }
  if (state.selected.includes(id)) {
    state.selected = state.selected.filter((seat) => seat !== id);
    state.message = "";
  } else if (state.selected.length === MAX_SEATS) {
    state.message = `You can pick up to ${MAX_SEATS} seats.`;
  } else {
    state.selected.push(id);
    state.message = "";
  }
  if (state.selected.length === 0) {
    stopHold();
  } else if (holdTimer === null) {
    startHold();
  }
  render();
}

// The interval that counts your hold down, or null while none runs.
let holdTimer = null;

// Starts holding your seats for HOLD_SECONDS.
function startHold() {
  state.secondsLeft = HOLD_SECONDS;
  holdTimer = setInterval(tick, 1000);
}

// Stops the hold's interval.
function stopHold() {
  clearInterval(holdTimer);
  holdTimer = null;
}

// Runs once a second while your seats are held.
function tick() {
  state.secondsLeft -= 1;
  if (state.secondsLeft === 0) {
    releaseSeats("Your hold ran out, so your seats were released.");
    return;
  }
  render();
}

// Puts back every picked seat, stops the hold and shows `message` under the map.
function releaseSeats(message) {
  stopHold();
  state.selected = [];
  state.message = message;
  render();
}

// Reads the taken seats saved on this device, or the seats sold before the page opened.
function loadTaken() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) {
    return [...BOOKED_EARLIER];
  }
  return JSON.parse(saved);
}

// Saves the taken seats on this device.
function saveTaken() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.taken));
}

// Books the picked seats for `name` and shows what was booked.
function bookSeats(name) {
  const seats = [...state.selected].sort();
  state.taken.push(...seats);
  saveTaken();
  confirmation.textContent = `Booked for ${name}: ${seats.join(", ")}. Total: $${totalPrice(seats)}.`;
  form.reset();
  releaseSeats("");
}

// One listener for every seat, even the ones render() makes later.
seatMap.addEventListener("click", (event) => {
  const seat = event.target.closest(".seat");
  if (seat === null) {
    return;
  }
  toggleSeat(seat.dataset.seat);
});

clearButton.addEventListener("click", () => {
  releaseSeats("");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const problem = bookingProblem(nameInput.value, emailInput.value, state.selected);
  formError.textContent = problem;
  if (problem !== "") {
    return;
  }
  bookSeats(nameInput.value.trim());
});

state.taken = loadTaken();
render();
