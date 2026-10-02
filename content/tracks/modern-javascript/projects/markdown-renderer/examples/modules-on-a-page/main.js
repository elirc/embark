// main.js: the page's only script. It imports what it needs.
import { toFahrenheit, roundTo } from "./units.js";

const box = document.querySelector("#celsius");
const answer = document.querySelector("#answer");

function showAnswer() {
  const fahrenheit = roundTo(toFahrenheit(Number(box.value)), 1);
  answer.textContent = `${box.value} °C is ${fahrenheit} °F`;
}

box.addEventListener("input", showAnswer);
showAnswer();
console.log(toFahrenheit(100));
