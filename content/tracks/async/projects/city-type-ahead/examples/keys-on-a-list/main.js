const box = document.querySelector("#box");
const list = document.querySelector("#fruit");
const chosen = document.querySelector("#chosen");

const state = { items: ["Apricot", "Banana", "Cherry"], active: -1 };

function render() {
  list.innerHTML = "";
  for (let index = 0; index < state.items.length; index++) {
    const li = document.createElement("li");
    li.textContent = state.items[index];
    li.classList.toggle("active", index === state.active);
    list.append(li);
  }
}

box.addEventListener("keydown", (event) => {
  const last = state.items.length - 1;
  if (event.key === "ArrowDown") {
    event.preventDefault();
    state.active = Math.min(state.active + 1, last);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    state.active = Math.max(state.active - 1, 0);
  } else if (event.key === "Enter" && state.active >= 0) {
    chosen.textContent = `Chosen: ${state.items[state.active]}`;
  }
  console.log(event.key, "-> active is", state.active);
  render();
});

render();
console.log("Math.min(3, 2) is", Math.min(3, 2), "and Math.max(-1, 0) is", Math.max(-1, 0));
