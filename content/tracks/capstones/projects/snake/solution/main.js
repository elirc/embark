// Snake
// These settings are locked. Build the game below the line.
const SIZE = 20; // the board is SIZE cells wide and SIZE cells tall
const START_SPEED = 200; // milliseconds between moves when a game starts
const SPEED_STEP = 20; // how many milliseconds faster each new level is
const MIN_SPEED = 80; // the snake never moves faster than this
const POINTS_PER_LEVEL = 3; // a new level starts every time the score grows by this much
const BEST_KEY = "snake-best"; // the localStorage key for the high score
// ---- Your code goes below this line. ----

const board = document.querySelector("#board");
const scoreText = document.querySelector("#score");
const levelText = document.querySelector("#level");
const bestText = document.querySelector("#best");
const statusText = document.querySelector("#status");
const pauseButton = document.querySelector("#pause");
const restartButton = document.querySelector("#restart");

// Every game starts with this snake: three cells long, head first, facing right.
const START_SNAKE = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
];

// Which way each arrow key points, as one step on the board.
const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

// What the status line says in each state of the game.
const MESSAGES = {
  playing: "Use the arrow keys to steer.",
  paused: "Paused. Press Space to carry on.",
  over: "Game over! Press Restart to play again.",
};

// ---- Pure helpers: they only read their arguments and return a new value. ----

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

function nextHead(head, direction) {
  return { x: head.x + direction.x, y: head.y + direction.y };
}

function moveSnake(snake, direction, grow) {
  const moved = [nextHead(snake[0], direction), ...snake];
  return grow ? moved : moved.slice(0, -1);
}

function isOpposite(a, b) {
  return a.x === -b.x && a.y === -b.y;
}

function freeCells(snake) {
  const free = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cell = { x, y };
      if (!snake.some((part) => sameCell(part, cell))) {
        free.push(cell);
      }
    }
  }
  return free;
}

function placeFood(snake) {
  const free = freeCells(snake);
  return free[Math.floor(Math.random() * free.length)];
}

function hitsWall(cell) {
  return cell.x < 0 || cell.y < 0 || cell.x >= SIZE || cell.y >= SIZE;
}

function hitsSelf(head, body) {
  return body.some((part) => sameCell(part, head));
}

function speedFor(score) {
  const level = Math.floor(score / POINTS_PER_LEVEL);
  return Math.max(MIN_SPEED, START_SPEED - level * SPEED_STEP);
}

function levelFor(score) {
  return Math.floor(score / POINTS_PER_LEVEL) + 1;
}

// ---- The high score, kept in localStorage between visits. ----

function loadBest() {
  const saved = Number(localStorage.getItem(BEST_KEY));
  return Number.isInteger(saved) && saved > 0 ? saved : 0;
}

// ---- The game ----

function newGame(best) {
  return {
    snake: START_SNAKE,
    direction: { x: 1, y: 0 },
    nextDirection: { x: 1, y: 0 },
    food: placeFood(START_SNAKE),
    score: 0,
    best,
    speed: START_SPEED,
    status: "playing",
  };
}

let state = newGame(loadBest());
let timerId = null;

function startLoop() {
  clearInterval(timerId);
  timerId = setInterval(tick, state.speed);
}

function stopLoop() {
  clearInterval(timerId);
  timerId = null;
}

function tick() {
  const direction = state.nextDirection;
  const head = nextHead(state.snake[0], direction);
  const eats = sameCell(head, state.food);
  const snake = moveSnake(state.snake, direction, eats);
  if (hitsWall(head) || hitsSelf(head, snake.slice(1))) {
    endGame();
    return;
  }
  state.snake = snake;
  state.direction = direction;
  if (eats) {
    state.score += 1;
    state.food = placeFood(snake);
    const speed = speedFor(state.score);
    if (speed !== state.speed) {
      state.speed = speed;
      startLoop();
    }
  }
  render();
}

function endGame() {
  stopLoop();
  state.status = "over";
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem(BEST_KEY, String(state.best));
  }
  render();
}

function turn(key) {
  const direction = DIRECTIONS[key];
  if (state.status !== "playing" || isOpposite(direction, state.direction)) {
    return;
  }
  state.nextDirection = direction;
}

function togglePause() {
  if (state.status === "over") {
    return;
  }
  if (state.status === "playing") {
    state.status = "paused";
    stopLoop();
  } else {
    state.status = "playing";
    startLoop();
  }
  render();
}

function restart() {
  state = newGame(state.best);
  startLoop();
  render();
}

// ---- Drawing: the page is a picture of the state. ----

function buildBoard() {
  const cells = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.x = x;
      cell.dataset.y = y;
      board.append(cell);
      cells.push(cell);
    }
  }
  return cells;
}

// The cells are created once. render() only changes their classes.
const cells = buildBoard();

function render() {
  const head = state.snake[0];
  for (const cell of cells) {
    const spot = { x: Number(cell.dataset.x), y: Number(cell.dataset.y) };
    cell.classList.toggle("food", sameCell(spot, state.food));
    cell.classList.toggle("snake", state.snake.some((part) => sameCell(part, spot)));
    cell.classList.toggle("head", sameCell(spot, head));
    cell.classList.toggle("crash", sameCell(spot, head) && state.status === "over");
  }
  scoreText.textContent = `Score: ${state.score}`;
  levelText.textContent = `Level ${levelFor(state.score)}`;
  bestText.textContent = `Best: ${state.best}`;
  statusText.textContent = MESSAGES[state.status];
  pauseButton.textContent = state.status === "paused" ? "Resume" : "Pause";
}

// ---- Listeners: they turn what the player does into changes of state. ----

document.addEventListener("keydown", (event) => {
  if (DIRECTIONS[event.key] !== undefined) {
    event.preventDefault();
    turn(event.key);
  } else if (event.key === " " && event.target.closest("button") === null) {
    event.preventDefault();
    togglePause();
  }
});
pauseButton.addEventListener("click", togglePause);
restartButton.addEventListener("click", restart);

render();
startLoop();
