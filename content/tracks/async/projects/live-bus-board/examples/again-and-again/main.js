import { BASE_URL } from "hoist/api";

const toggle = document.querySelector("#toggle");
const log = document.querySelector("#log");

let timer = null; // the interval's id while checks run, or null
let busy = false; // true while a check is on its way
let checks = 0;

async function check() {
  if (busy) {
    console.log("Still busy, so this tick is skipped.");
    return;
  }
  busy = true;
  const started = Date.now();
  const response = await fetch(`${BASE_URL}/stops`);
  checks += 1;
  const item = document.createElement("li");
  item.textContent = `Check ${checks}: status ${response.status} after ${Date.now() - started} ms`;
  log.prepend(item);
  busy = false;
}

toggle.addEventListener("click", () => {
  if (timer === null) {
    timer = setInterval(check, 3000);
    toggle.textContent = "Stop checking";
  } else {
    clearInterval(timer);
    timer = null;
    toggle.textContent = "Start checking";
  }
});

check();
