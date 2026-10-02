const checkButton = document.querySelector("#check");
const statusLine = document.querySelector("#status");

const state = { loading: false, wind: "" };

// Pretends to ask a slow service: the answer comes after one second.
function askForWind() {
  return new Promise((resolve) => {
    setTimeout(() => resolve("12 knots from the west"), 1000);
  });
}

function render() {
  statusLine.textContent = state.loading ? "Loading..." : state.wind;
  checkButton.disabled = state.loading;
}

async function checkWind() {
  state.loading = true;
  render();
  console.log("Button disabled:", checkButton.disabled);
  state.wind = await askForWind();
  state.loading = false;
  render();
  console.log("Button disabled:", checkButton.disabled);
}

checkButton.addEventListener("click", checkWind);
checkWind();
