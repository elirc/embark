import { size, setCell } from "hoist/grid";

size(6, 4);

// A street lamp: where it stands, and whether it is on.
class Lamp {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.on = false;
  }

  switchOn() {
    this.on = true;
  }

  draw() {
    setCell(this.x, this.y, this.on ? "gold" : "dimgray");
  }
}

const lamps = [new Lamp(0, 0), new Lamp(2, 1), new Lamp(4, 2)];
lamps[1].switchOn();

for (const lamp of lamps) {
  lamp.draw();
}

console.log(lamps[1]);
console.log(lamps[0] instanceof Lamp);
console.log(lamps[0].draw === lamps[2].draw);
