import { size, setCell } from "hoist/grid";

size(7, 4);

class Light {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.on = true;
  }

  get colour() {
    return this.on ? "white" : "dimgray";
  }

  draw() {
    setCell(this.x, this.y, this.colour);
  }
}

// A warning light is red while it is on.
class WarningLight extends Light {
  get colour() {
    return this.on ? "red" : super.colour;
  }
}

// A beacon draws itself, then a glow above it.
class Beacon extends Light {
  constructor(x, y) {
    super(x, y);
    this.glow = "orange";
  }

  draw() {
    super.draw();
    setCell(this.x, this.y - 1, this.glow);
  }
}

const lights = [new Light(1, 3), new WarningLight(3, 3), new Beacon(5, 3)];
for (const light of lights) {
  light.draw();
}

const beacon = lights[2];
console.log(beacon instanceof Beacon, beacon instanceof Light);
console.log(Object.getPrototypeOf(beacon) === Beacon.prototype);
console.log(Object.getPrototypeOf(Beacon.prototype) === Light.prototype);
