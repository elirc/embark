const list = document.querySelector("#plants");
let plants = [
  { id: 4, name: "Fern" },
  { id: 9, name: "Cactus" },
  { id: 12, name: "Ivy" },
];

function draw() {
  list.innerHTML = "";
  for (const plant of plants) {
    const item = document.createElement("li");
    item.dataset.id = plant.id;
    item.textContent = `${plant.name} `;
    const button = document.createElement("button");
    button.className = "remove";
    button.textContent = "Remove";
    item.append(button);
    list.append(item);
  }
}

list.addEventListener("click", (event) => {
  if (!event.target.matches(".remove")) {
    return;
  }
  const id = event.target.closest("li").dataset.id;
  console.log(typeof id, id === 9, Number(id) === 9);
  plants = plants.filter((plant) => plant.id !== Number(id));
  draw();
});

draw();
console.log("Click Remove next to a plant.");
