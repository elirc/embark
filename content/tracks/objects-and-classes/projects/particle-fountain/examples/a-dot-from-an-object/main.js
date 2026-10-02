const box = document.querySelector("#box");
const info = document.querySelector("#info");

class Ball {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
  }
}

const balls = [new Ball(40, 150, "tomato"), new Ball(150, 100, "orchid"), new Ball(260, 50, "gold")];

function render(list) {
  box.innerHTML = "";
  list.forEach((ball) => {
    const dot = document.createElement("div");
    dot.className = "dot";
    dot.style.left = `${ball.x}px`;
    dot.style.top = `${ball.y}px`;
    dot.style.background = ball.color;
    box.append(dot);
  });
  info.textContent = `${list.length} balls drawn`;
}

render(balls);

// Try this: change a ball's numbers, or add a fourth Ball to the array.
