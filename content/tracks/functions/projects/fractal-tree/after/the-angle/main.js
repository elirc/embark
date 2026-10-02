// Fractal tree
// One function that calls itself draws a whole tree.
import { move, turn, penUp, penDown, goto, circle, color, width } from "hoist/pen";

// Your code goes below this line.

function branch(length, depth, angle) {
  if (depth === 0) {
    return;
  }
  width(depth);
  if (depth > 3) {
    color("sienna");
  } else {
    color("forestgreen");
  }
  move(length);
  turn(-angle);
  branch(length * 0.7, depth - 1, angle);
  turn(angle * 2);
  branch(length * 0.7, depth - 1, angle);
  turn(-angle);
  penUp();
  move(-length);
  penDown();
}

penUp();
goto(0, -180);
penDown();
branch(80, 7, 25);

penUp();
goto(150, -180);
penDown();
branch(30, 4, 40);
