// Fractal tree
// One function that calls itself draws a whole tree.
import { move, turn, penUp, penDown, goto, circle, color, width } from "hoist/pen";

// Your code goes below this line.

function branch(length, depth) {
  if (depth === 0) {
    return;
  }
  move(length);
  turn(-30);
  branch(length * 0.7, depth - 1);
  turn(60);
  branch(length * 0.7, depth - 1);
  turn(-30);
  penUp();
  move(-length);
  penDown();
}

penUp();
goto(0, -180);
penDown();
branch(80, 7);
