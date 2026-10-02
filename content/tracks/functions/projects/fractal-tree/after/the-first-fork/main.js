// Fractal tree
// One function that calls itself draws a whole tree.
import { move, turn, penUp, penDown, goto, circle, color, width } from "hoist/pen";

// Your code goes below this line.

function branch(length) {
  move(length);
  turn(-30);
  move(length * 0.7);
  move(-length * 0.7);
  turn(60);
  move(length * 0.7);
  move(-length * 0.7);
  turn(-30);
  penUp();
  move(-length);
  penDown();
}

penUp();
goto(0, -180);
penDown();
branch(80);
