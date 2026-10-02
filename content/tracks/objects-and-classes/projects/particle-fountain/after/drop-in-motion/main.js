// Particle fountain: water drops and sparks, each one an object
// The stage is 400 x 400 pixels. x grows to the right and y grows downwards.
const GRAVITY = 0.25; // how much faster a particle falls after every frame
const DROP_LIFE = 60; // how many frames a drop lives
const SPARK_LIFE = 30; // how many frames a spark lives
const DROPS_PER_FRAME = 2; // new drops in every frame
const SPARK_EVERY = 5; // one spark every 5 frames
const DROP_COLOR = "#7dd3fc";
const SPARK_COLOR = "gold";

const stage = document.querySelector("#stage");
const statusLine = document.querySelector("#status");
const pauseButton = document.querySelector("#pause");

// ---- Your code goes below this line. ----
class Particle {
  constructor(x, y, vx, vy, life, color) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.color = color;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += GRAVITY;
    this.life -= 1;
  }
}

function render(particles) {
  stage.innerHTML = "";
  particles.forEach((particle) => {
    const dot = document.createElement("div");
    dot.className = "particle";
    dot.style.left = `${particle.x}px`;
    dot.style.top = `${particle.y}px`;
    dot.style.background = particle.color;
    stage.append(dot);
  });
}

const drop = new Particle(200, 380, 1, -5, DROP_LIFE, DROP_COLOR);
drop.update();
drop.update();
drop.update();
statusLine.textContent = `Drop at ${drop.x}, ${drop.y}`;
render([drop]);

function loop() {
  drop.update();
  render([drop]);
  statusLine.textContent = `Drop at ${drop.x}, ${drop.y}`;
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
