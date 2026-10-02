// Colour mixer
// The page is in index.html. Write your code below these two lines.

const red = document.querySelector("#red");
const green = document.querySelector("#green");
const blue = document.querySelector("#blue");

const redValue = document.querySelector("#red-value");
const greenValue = document.querySelector("#green-value");
const blueValue = document.querySelector("#blue-value");

// Shows the sliders' current values on the page.
function update() {
  redValue.textContent = red.value;
  greenValue.textContent = green.value;
  blueValue.textContent = blue.value;
}

red.addEventListener("input", update);
green.addEventListener("input", update);
blue.addEventListener("input", update);

update();
