const lamp = document.querySelector("#lamp");

const state = {
  on: false,
};

function render() {
  lamp.textContent = state.on ? "On" : "Off";
  lamp.classList.toggle("on", state.on);
}

function toggle() {
  state.on = !state.on;
  render();
}

// A click on the lamp button.
lamp.addEventListener("click", toggle);

// A key pressed anywhere on the page.
document.addEventListener("keydown", (event) => {
  console.log(`You pressed: "${event.key}"`);
  if (event.key === "l") {
    toggle();
  }
});

render();
