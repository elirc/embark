const box = document.querySelector("#box");
const info = document.querySelector("#info");

class Ball {
  constructor(x, y, vx, vy) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.3; // gravity: a little faster downwards every frame
    if (this.y > 190) {
      this.y = 190; // the floor
      this.vy = -this.vy * 0.8; // bounce, losing some speed
    }
  }
}

const ball = new Ball(20, 40, 2, 0);
const dot = document.createElement("div");
dot.className = "dot";
box.append(dot);

let frames = 0;

function loop() {
  ball.update();
  frames += 1;
  dot.style.left = `${ball.x}px`;
  dot.style.top = `${ball.y}px`;
  info.textContent = `Frame ${frames}: x ${Math.round(ball.x)}, y ${Math.round(ball.y)}`;
  if (ball.x < 290) {
    requestAnimationFrame(loop);
  }
}

requestAnimationFrame(loop);
