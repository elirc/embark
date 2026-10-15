const box = document.querySelector("#box");
const LINES = ["top", "bottom"];
const EMPTY = ["top-3", "bottom-5"]; // cups with no egg in them

for (const line of LINES) {
  const row = document.createElement("div");
  row.className = "line";
  for (let cup = 1; cup <= 6; cup++) {
    const id = `${line}-${cup}`;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = cup;
    button.dataset.cup = id;
    if (EMPTY.includes(id)) {
      button.disabled = true;
    }
    row.append(button);
  }
  box.append(row);
}

const third = document.querySelector('[data-cup="top-3"]');
console.log(third.dataset.cup, third.disabled);
console.log(third.outerHTML);
console.log("Cups:", document.querySelectorAll("#box button").length);
