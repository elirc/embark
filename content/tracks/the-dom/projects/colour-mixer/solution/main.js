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

const saveButton = document.querySelector("#save");
const palette = document.querySelector("#palette");

// Every saved colour, as an object such as { r: 64, g: 160, b: 208 }.
const saved = [];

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

// Moves the sliders to a saved colour and shows it.
function showColour(colour) {
  red.value = colour.r;
  green.value = colour.g;
  blue.value = colour.b;
  update();
}

// Draws one list item for every saved colour.
function renderPalette() {
  palette.innerHTML = "";
  for (const colour of saved) {
    const item = document.createElement("li");
    item.textContent = hexColour(colour.r, colour.g, colour.b);
    item.style.backgroundColor = `rgb(${colour.r}, ${colour.g}, ${colour.b})`;
    item.classList.toggle("light", isLight(colour.r, colour.g, colour.b));
    item.tabIndex = 0;
    item.setAttribute("role", "button");
    item.addEventListener("click", () => {
      showColour(colour);
    });
    item.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        showColour(colour);
      }
    });
    palette.append(item);
  }
}

// Saves the sliders' colour, unless it is saved already.
function saveSwatch() {
  const colour = { r: Number(red.value), g: Number(green.value), b: Number(blue.value) };
  const already = saved.some((c) => c.r === colour.r && c.g === colour.g && c.b === colour.b);
  if (already) {
    return;
  }
  saved.push(colour);
  renderPalette();
}

red.addEventListener("input", update);
green.addEventListener("input", update);
blue.addEventListener("input", update);
saveButton.addEventListener("click", saveSwatch);

update();
