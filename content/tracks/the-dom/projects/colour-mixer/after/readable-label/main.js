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
const hexLabel = document.querySelector("#hex");

// Writes a number from 0 to 255 as two hex digits.
function toHex(n) {
  return n.toString(16).padStart(2, "0").toUpperCase();
}

// Writes a colour as a hex code, such as #40A0D0.
function hexColour(r, g, b) {
  return "#" + toHex(r) + toHex(g) + toHex(b);
}

// True when a colour is bright enough to need dark text on it.
function isLight(r, g, b) {
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 150;
}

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
  hexLabel.textContent = hexColour(r, g, b);
  swatch.classList.toggle("light", isLight(r, g, b));
}

red.addEventListener("input", update);
green.addEventListener("input", update);
blue.addEventListener("input", update);

update();
