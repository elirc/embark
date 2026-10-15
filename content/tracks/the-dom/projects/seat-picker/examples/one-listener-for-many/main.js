const daysBox = document.querySelector("#days");
const chosenLine = document.querySelector("#chosen");
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

let chosen = [];

function render() {
  daysBox.innerHTML = "";
  for (const day of DAYS) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = day;
    button.dataset.day = day;
    button.classList.toggle("on", chosen.includes(day));
    daysBox.append(button);
  }
  chosenLine.textContent = chosen.length === 0 ? "Chosen: none" : `Chosen: ${chosen.join(", ")}`;
}

// One listener on the box hears clicks on every button inside it.
daysBox.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button === null) {
    return; // the click landed in a gap between the buttons
  }
  const day = button.dataset.day;
  if (chosen.includes(day)) {
    chosen = chosen.filter((d) => d !== day);
  } else {
    chosen.push(day);
  }
  console.log("Clicked", day, "and now chosen is", chosen);
  render();
});

render();
