class Jar {
  constructor(label) {
    this.label = label;
    this.days = 0;
  }

  age() {
    this.days += 1;
  }
}

// A shelf has jars: it holds them and looks after them.
class Shelf {
  constructor() {
    this.jars = [];
    this.checks = 0;
  }

  add(jar) {
    this.jars.push(jar);
  }

  // An arrow function keeps the shelf's `this`.
  check() {
    this.jars.forEach((jar) => {
      jar.age();
      this.checks += 1;
    });
  }

  // A function callback gets its own `this`, which is undefined here.
  brokenCheck() {
    this.jars.forEach(function (jar) {
      jar.age();
      this.checks += 1;
    });
  }
}

const shelf = new Shelf();
shelf.add(new Jar("Plum jam"));
shelf.add(new Jar("Pickles"));

shelf.check();
console.log("Checks so far:", shelf.checks);

try {
  shelf.brokenCheck();
} catch (error) {
  console.log(error.name, "-", error.message);
}

const loose = shelf.check;
try {
  loose();
} catch (error) {
  console.log("A method on its own:", error.message);
}
[1, 2].forEach(() => shelf.check());
console.log("Checks now:", shelf.checks);
