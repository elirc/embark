// Constellation map: The Lantern
// A star chart drawn with the pen. Write your code below this line.
import { move, turn, penUp, penDown, goto, circle } from "hoist/pen";

// The emblem: a small star in the top-left corner.
penUp();
goto(-170, 150);
penDown();
move(40);
turn(144);
move(40);
turn(144);
move(40);
turn(144);
move(40);
turn(144);
move(40);
turn(144);

// The five stars of the Lantern.
penUp();
goto(0, 110);
penDown();
circle(6);
penUp();
goto(70, 40);
penDown();
circle(6);
penUp();
goto(40, -60);
penDown();
circle(6);
penUp();
goto(-40, -60);
penDown();
circle(6);
penUp();
goto(-70, 40);
penDown();
circle(6);
