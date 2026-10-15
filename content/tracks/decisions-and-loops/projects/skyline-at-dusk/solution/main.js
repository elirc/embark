// Skyline at dusk: a street of towers, drawn with loops and decisions.
// Tower number i has its left edge at x = -190 + i * 50 and stands on the street.
import { penUp, penDown, goto, circle, color, width, fill } from "hoist/pen";

const street = -150;
const towerWidth = 40;
const towerCount = 8;

// The evening sky and the street, drawn for you.
color("midnightblue");
penUp();
goto(-200, street);
penDown();
goto(200, street);
goto(200, 200);
goto(-200, 200);
goto(-200, street);
fill();
color("dimgray");
goto(-200, -200);
goto(200, -200);
goto(200, street);
fill();

// Your code below.
let litWindows = 0;

for (let i = 0; i < towerCount; i++) {
  const x = -190 + i * 50;

  let height;
  if (i === 3 || i === 4) {
    height = 220;
  } else if (i % 2 === 0) {
    height = 160;
  } else {
    height = 100;
  }

  switch (i % 3) {
    case 0:
      color("slategray");
      break;
    case 1:
      color("steelblue");
      break;
    default:
      color("cadetblue");
  }

  penUp();
  goto(x, street);
  penDown();
  goto(x + towerWidth, street);
  goto(x + towerWidth, street + height);
  goto(x, street + height);
  goto(x, street);
  fill();

  color("gold");
  for (let floor = 1; floor * 20 < height; floor++) {
    if ((floor + i) % 3 === 0) {
      continue;
    }
    penUp();
    goto(x + 20, street + floor * 20);
    penDown();
    circle(5);
    litWindows++;
  }
}

// The stars.
const moonX = 140;
color("white");
let sx = -180;
let high = true;
while (sx < 200) {
  if (sx > moonX - 30) {
    break;
  }
  penUp();
  goto(sx, high ? 175 : 145);
  penDown();
  circle(2);
  high = !high;
  sx += 45;
}

// The moon.
color("lemonchiffon");
width(5);
penUp();
goto(moonX, 150);
penDown();
for (let r = 4; r <= 24; r += 4) {
  circle(r);
}
width(2);

console.log(`Lit windows: ${litWindows}`);
