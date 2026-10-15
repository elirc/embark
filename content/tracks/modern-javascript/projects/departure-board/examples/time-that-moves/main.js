const left = document.querySelector("#left");

// numeric "always" writes "in 1 minute"; numeric "auto" may write "tomorrow" or "now".
const always = new Intl.RelativeTimeFormat("en", { numeric: "always" });
const auto = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
console.log(always.format(1, "day"), "|", auto.format(1, "day"));
console.log(always.format(0, "minute"), "|", auto.format(0, "minute"));
console.log(always.format(-3, "hour"));

// A pretend clock: 10 minutes to go, and one minute passes every second.
let minutesLeft = 10;

function draw() {
  left.textContent = minutesLeft === 0 ? "now" : always.format(minutesLeft, "minute");
}

const timer = setInterval(() => {
  minutesLeft -= 1;
  draw();
  if (minutesLeft === 0) {
    clearInterval(timer);
  }
}, 1000);

draw();
