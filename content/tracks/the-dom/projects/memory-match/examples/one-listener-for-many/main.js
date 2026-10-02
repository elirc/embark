const SEATS = ["A1", "A2", "A3", "B1", "B2", "B3"];

const state = {
  chosen: [],
};

const seatsBox = document.querySelector("#seats");
const summary = document.querySelector("#summary");

function render() {
  seatsBox.innerHTML = "";
  SEATS.forEach((name, index) => {
    const seat = document.createElement("button");
    seat.type = "button";
    seat.className = "seat";
    seat.dataset.index = index;
    seat.textContent = name;
    if (state.chosen.includes(index)) {
      seat.classList.add("chosen");
    }
    seatsBox.append(seat);
  });
  summary.textContent = `Seats chosen: ${state.chosen.length}`;
}

// One listener on the box handles clicks on every seat inside it.
seatsBox.addEventListener("click", (event) => {
  const seat = event.target.closest(".seat");
  if (seat === null) {
    return; // the click landed in a gap between the seats
  }
  const index = Number(seat.dataset.index);
  if (!state.chosen.includes(index)) {
    state.chosen.push(index);
  }
  render();
});

render();
