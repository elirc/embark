// A rain barrel that holds up to 100 litres.
class Barrel {
  constructor() {
    this.litres = 0; // goes through the setter
  }

  get litres() {
    return this._litres;
  }

  set litres(value) {
    if (value < 0 || value > 100) {
      throw new RangeError(`A barrel holds 0 to 100 litres, not ${value}.`);
    }
    this._litres = value;
  }

  // Worked out from litres every time it is read.
  get state() {
    if (this.litres === 0) {
      return "empty";
    }
    if (this.litres < 100) {
      return "filling";
    }
    return "full";
  }

  rain(litres = 10) {
    this.litres += litres;
  }
}

const barrel = new Barrel();
console.log(barrel.state);
barrel.rain();
barrel.rain(30);
console.log(barrel.litres, barrel.state);

try {
  barrel.litres = 250;
} catch (error) {
  console.log(error.name, error.message);
}
console.log(barrel.litres, "litres are still in the barrel");
