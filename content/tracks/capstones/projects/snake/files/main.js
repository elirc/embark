// Snake
// These settings are locked. Build the game below the line.
const SIZE = 20; // the board is SIZE cells wide and SIZE cells tall
const START_SPEED = 200; // milliseconds between moves when a game starts
const SPEED_STEP = 20; // how many milliseconds faster each new level is
const MIN_SPEED = 80; // the snake never moves faster than this
const POINTS_PER_LEVEL = 3; // a new level starts every time the score grows by this much
const BEST_KEY = "snake-best"; // the localStorage key for the high score
// ---- Your code goes below this line. ----

// A sketch of the state, to start from. Change it as the game grows.
//
//   state = {
//     snake: [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }], // head first
//     direction: { x: 1, y: 0 }, // one step to the right
//     food: { x: 14, y: 10 },
//     score: 0,
//     status: "playing",
//   }
//
// The checks call these functions by name, so use these names when a milestone asks for them:
// render, nextHead, moveSnake, isOpposite, freeCells, placeFood, hitsWall, hitsSelf, speedFor
