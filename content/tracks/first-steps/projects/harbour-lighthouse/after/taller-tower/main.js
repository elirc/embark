// Harbour lighthouse
// Every size in the picture is worked out from the three numbers below.
import { penUp, penDown, goto, circle, color, width, fill } from "hoist/pen";

const ground = -120;
const towerWidth = 72;
const towerHeight = 200;

// The sea, drawn for you. If the program stops with an error, read it and fix the line it names.
penUp();
goto(-200, ground);
penDown();
color("steelblue");
goto(200, ground);
goto(200, -200);
goto(-200, -200);
goto(-200, ground);
fill();

// Back to a black pen for the lighthouse.
color("black");

// Your code below.
const left = -towerWidth / 2;
const right = towerWidth / 2;
const towerTop = ground + towerHeight;

// The tower.
penUp();
goto(left, ground);
penDown();
goto(right, ground);
goto(right, towerTop);
goto(left, towerTop);
goto(left, ground);

// Two stripes.
const band = towerHeight / 4;
let stripeY = ground + band;
color("crimson");
width(12);
penUp();
goto(left, stripeY);
penDown();
goto(right, stripeY);

stripeY = stripeY + band * 2;
penUp();
goto(left, stripeY);
penDown();
goto(right, stripeY);
width(2);

// The lamp.
const lampRadius = towerWidth / 3;
const lampY = towerTop + lampRadius;
color("gold");
penUp();
goto(0, lampY);
penDown();
circle(lampRadius);

// The roof.
const roofY = lampY + lampRadius;
penUp();
goto(left, roofY);
penDown();
goto(right, roofY);
goto(0, roofY + 30);
goto(left, roofY);
fill("crimson");

// The beams.
color("orange");
penUp();
goto(0, lampY);
penDown();
goto(200, lampY + 40);
penUp();
goto(0, lampY);
penDown();
goto(-200, lampY + 40);

console.log(`The lamp shines ${lampY - ground} px above the sea.`);
