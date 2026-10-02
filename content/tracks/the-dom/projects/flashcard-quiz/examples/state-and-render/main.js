const plants = [
  { name: "Fern", water: "every 3 days" },
  { name: "Cactus", water: "every 2 weeks" },
  { name: "Basil", water: "every day" },
];

// Everything that can change lives in one object.
const state = {
  index: 1,
};

const nameText = document.querySelector("#plant-name");
const wateringText = document.querySelector("#watering");
const positionText = document.querySelector("#position");

// render() reads state and makes the page match it.
function render() {
  const plant = plants[state.index];
  nameText.textContent = plant.name;
  wateringText.textContent = `Water it ${plant.water}.`;
  positionText.textContent = `${state.index + 1} / ${plants.length}`;
}

render();
