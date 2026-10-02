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

  get alive() {
    return this.life > 0;
  }

  get kind() {
    return "drop";
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += GRAVITY;
    this.life -= 1;
  }
}

class Spark extends Particle {
  constructor(x, y, vx, vy) {
    super(x, y, vx, vy, SPARK_LIFE, SPARK_COLOR);
  }

  get kind() {
    return "spark";
  }

  update() {
    super.update();
    this.vy -= GRAVITY / 2;
  }
}

class Fountain {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.particles = [];
    this.frame = 0;
    this.running = true;
  }

  spawn() {
    for (let i = 0; i < DROPS_PER_FRAME; i++) {
      const vx = Math.random() * 2 - 1;
      const vy = -4 - Math.random() * 2;
      this.particles.push(new Particle(this.x, this.y, vx, vy, DROP_LIFE, DROP_COLOR));
    }
    if (this.frame % SPARK_EVERY === 0) {
      const vx = Math.random() * 4 - 2;
      this.particles.push(new Spark(this.x, this.y, vx, -3));
    }
  }

  update() {
    this.frame += 1;
    this.spawn();
    this.particles.forEach((particle) => particle.update());
    this.particles = this.particles.filter((particle) => particle.alive);
  }

  toggle() {
    this.running = !this.running;
    return this.running;
  }
}

function render(particles) {
  stage.innerHTML = "";
  particles.forEach((particle) => {
    const dot = document.createElement("div");
    dot.className = `particle ${particle.kind}`;
    dot.style.left = `${particle.x}px`;
    dot.style.top = `${particle.y}px`;
    dot.style.background = particle.color;
    stage.append(dot);
  });
  const sparks = particles.filter((particle) => particle instanceof Spark);
  statusLine.textContent = `Particles: ${particles.length} (${sparks.length} sparks)`;
}

const fountain = new Fountain(200, 380);

function loop() {
  if (fountain.running) {
    fountain.update();
    render(fountain.particles);
  }
  requestAnimationFrame(loop);
}

pauseButton.addEventListener("click", () => {
  fountain.toggle();
  pauseButton.textContent = fountain.running ? "Pause" : "Resume";
});

render(fountain.particles);
requestAnimationFrame(loop);
