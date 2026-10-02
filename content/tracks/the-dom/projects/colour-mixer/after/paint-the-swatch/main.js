// Colour mixer
// The page is in index.html. Write your code below these two lines.

const red = document.querySelector("#red");
const green = document.querySelector("#green");
const blue = document.querySelector("#blue");

const redValue = document.querySelector("#red-value");
const greenValue = document.querySelector("#green-value");
const blueValue = document.querySelector("#blue-value");

const swatch = document.querySelector("#swatch");
const rgbLabel = document.querySelector("#rgb");

// Shows the sliders' current values on the page.
function update() {
  const r = Number(red.value);
  const g = Number(green.value);
  const b = Number(blue.value);

  redValue.textContent = r;
  greenValue.textContent = g;
  blueValue.textContent = b;

  const rgb = `rgb(${r}, ${g}, ${b})`;
  swatch.style.backgroundColor = rgb;
  rgbLabel.textContent = rgb;
}

red.addEventListener("input", update);
green.addEventListener("input", update);
blue.addEventListener("input", update);

update();
