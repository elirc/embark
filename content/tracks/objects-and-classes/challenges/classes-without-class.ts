import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call zoo. Leave it as it is.
function zoo(names) {
  const dogs = names.map((name, i) => new Dog(name, i % 2 === 0 ? "collie" : "pug"));
  const generic = new Animal("Generic");
  return {
    sounds: dogs.map((dog) => dog.speak()),
    described: dogs.map((dog) => dog.describe()),
    generic: [generic.speak(), generic.describe()],
    ownKeys: dogs.length > 0 ? Object.keys(dogs[0]) : [],
    sharedMethods: dogs.length < 2 || (dogs[0].speak === dogs[1].speak && dogs[0].kind === dogs[1].kind),
    dogsAreAnimals: dogs.every((dog) => dog instanceof Animal && dog instanceof Dog),
    genericIsNotADog: !(generic instanceof Dog),
    constructors: [Dog.prototype.constructor === Dog, Animal.prototype.constructor === Animal],
    usedClass: [Animal, Dog].some((fn) => String(fn).startsWith("class")),
  };
}
`;

export default defineChallenge({
  id: "classes-without-class",
  track: "objects-and-classes",
  title: "Classes without the class keyword",
  difficulty: "hard",
  access: "pro",
  concepts: ["prototype", "prototype-chain", "constructors", "inheritance", "call-apply-bind"],
  statement: `\`class\` is a newer way to write something JavaScript could always do with plain functions and prototypes. Seeing the old way shows what \`class\`, \`extends\` and \`super\` really do. Rewrite these two classes **without** the \`class\` keyword, so that they behave exactly the same:

\`\`\`js
class Animal {
  constructor(name) {
    this.name = name;
  }
  speak() {
    return \`\${this.name} makes a sound\`;
  }
  kind() {
    return "animal";
  }
  describe() {
    return \`\${this.name} (\${this.kind()})\`;
  }
}

class Dog extends Animal {
  constructor(name, breed) {
    super(name);
    this.breed = breed;
  }
  speak() {
    return \`\${super.speak()}: woof\`;
  }
  kind() {
    return \`\${this.breed} dog\`;
  }
}
\`\`\`

The pieces you need:

- A **constructor function** called with \`new\` gets a fresh object as \`this\`, whose prototype is the function's \`prototype\` object.
- Methods go on \`Animal.prototype\` so every animal **shares** one copy, instead of each getting its own.
- \`Animal.call(this, name)\` runs \`Animal\` on the dog being built: that is what \`super(name)\` does.
- \`Object.create(Animal.prototype)\` makes an object whose prototype is \`Animal.prototype\`. Use it as \`Dog.prototype\` so dogs inherit animal methods. Every \`prototype\` object normally has a \`constructor\` property pointing back at its function; a replaced one has lost it.
- \`super.speak()\` means "\`Animal.prototype.speak\`, called with this \`this\`".

The starter includes \`zoo(names)\`, which makes dogs and a plain animal and reports how they behave, which properties are their own, whether methods are shared, what \`instanceof\` says, and whether \`class\` was used. The tests call \`zoo\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`zoo(["Rex"])\` | \`{ sounds: ["Rex makes a sound: woof"], described: ["Rex (collie dog)"], generic: ["Generic makes a sound", "Generic (animal)"], ownKeys: ["name", "breed"], sharedMethods: true, dogsAreAnimals: true, genericIsNotADog: true, constructors: [true, true], usedClass: false }\` |`,
  functionName: "zoo",
  starter: `// 1. function Animal(name) { ... } sets this.name.
// 2. Put speak, kind and describe on Animal.prototype.
// 3. function Dog(name, breed) runs Animal on this, then sets this.breed.
// 4. Make Dog.prototype an object that inherits from Animal.prototype,
//    and give it back its constructor property.
// 5. Put Dog's own speak and kind on Dog.prototype. speak calls Animal's speak.
function Animal(name) {
  this.name = name;
  this.speak = function () {
    return \`\${this.name} makes a sound\`;
  };
}

function Dog(name, breed) {
  this.name = name;
  this.breed = breed;
}

${DRIVER}`,
  visibleTests: [
    {
      args: [["Rex"]],
      expected: {
        sounds: ["Rex makes a sound: woof"],
        described: ["Rex (collie dog)"],
        generic: ["Generic makes a sound", "Generic (animal)"],
        ownKeys: ["name", "breed"],
        sharedMethods: true,
        dogsAreAnimals: true,
        genericIsNotADog: true,
        constructors: [true, true],
        usedClass: false,
      },
    },
    {
      args: [["Rex", "Pip"]],
      expected: {
        sounds: ["Rex makes a sound: woof", "Pip makes a sound: woof"],
        described: ["Rex (collie dog)", "Pip (pug dog)"],
        generic: ["Generic makes a sound", "Generic (animal)"],
        ownKeys: ["name", "breed"],
        sharedMethods: true,
        dogsAreAnimals: true,
        genericIsNotADog: true,
        constructors: [true, true],
        usedClass: false,
      },
    },
  ],
  hiddenTests: [
    {
      args: [[]],
      expected: {
        sounds: [],
        described: [],
        generic: ["Generic makes a sound", "Generic (animal)"],
        ownKeys: [],
        sharedMethods: true,
        dogsAreAnimals: true,
        genericIsNotADog: true,
        constructors: [true, true],
        usedClass: false,
      },
      label: "no dogs: the plain animal still works",
    },
    {
      args: [["A", "B", "C"]],
      expected: {
        sounds: ["A makes a sound: woof", "B makes a sound: woof", "C makes a sound: woof"],
        described: ["A (collie dog)", "B (pug dog)", "C (collie dog)"],
        generic: ["Generic makes a sound", "Generic (animal)"],
        ownKeys: ["name", "breed"],
        sharedMethods: true,
        dogsAreAnimals: true,
        genericIsNotADog: true,
        constructors: [true, true],
        usedClass: false,
      },
      label: "three dogs share their methods",
    },
    {
      args: [[""]],
      expected: {
        sounds: [" makes a sound: woof"],
        described: [" (collie dog)"],
        generic: ["Generic makes a sound", "Generic (animal)"],
        ownKeys: ["name", "breed"],
        sharedMethods: true,
        dogsAreAnimals: true,
        genericIsNotADog: true,
        constructors: [true, true],
        usedClass: false,
      },
      label: "an empty name",
    },
    {
      args: [["Mr Bean", "Bo"]],
      expected: {
        sounds: ["Mr Bean makes a sound: woof", "Bo makes a sound: woof"],
        described: ["Mr Bean (collie dog)", "Bo (pug dog)"],
        generic: ["Generic makes a sound", "Generic (animal)"],
        ownKeys: ["name", "breed"],
        sharedMethods: true,
        dogsAreAnimals: true,
        genericIsNotADog: true,
        constructors: [true, true],
        usedClass: false,
      },
      label: "a name with a space",
    },
    {
      args: [["W", "X", "Y", "Z"]],
      expected: {
        sounds: ["W makes a sound: woof", "X makes a sound: woof", "Y makes a sound: woof", "Z makes a sound: woof"],
        described: ["W (collie dog)", "X (pug dog)", "Y (collie dog)", "Z (pug dog)"],
        generic: ["Generic makes a sound", "Generic (animal)"],
        ownKeys: ["name", "breed"],
        sharedMethods: true,
        dogsAreAnimals: true,
        genericIsNotADog: true,
        constructors: [true, true],
        usedClass: false,
      },
      label: "each dog keeps its own breed",
    },
  ],
  solution: `function Animal(name) {
  this.name = name;
}

Animal.prototype.speak = function () {
  return \`\${this.name} makes a sound\`;
};

Animal.prototype.kind = function () {
  return "animal";
};

Animal.prototype.describe = function () {
  return \`\${this.name} (\${this.kind()})\`;
};

function Dog(name, breed) {
  Animal.call(this, name);
  this.breed = breed;
}

Dog.prototype = Object.create(Animal.prototype);
Dog.prototype.constructor = Dog;

Dog.prototype.speak = function () {
  return \`\${Animal.prototype.speak.call(this)}: woof\`;
};

Dog.prototype.kind = function () {
  return \`\${this.breed} dog\`;
};

${DRIVER}`,
  explanation: `Each line of the solution is one piece of what \`class\` does for you.

- **Constructor function.** \`new Animal("Generic")\` makes an empty object whose prototype is \`Animal.prototype\`, runs \`Animal\` with \`this\` set to it, and returns it. Only data goes on \`this\`, which is why \`Object.keys(dog)\` is just \`["name", "breed"]\`.
- **Shared methods.** Methods assigned to \`Animal.prototype\` exist once, and every animal finds them through its prototype. The starter creates a new \`speak\` function inside the constructor for every animal, so methods are not shared and \`speak\` shows up as an own key.
- **\`super(name)\`** becomes \`Animal.call(this, name)\`: run the parent's constructor on the object being built.
- **\`extends\`** becomes \`Dog.prototype = Object.create(Animal.prototype)\`: the chain is now dog → \`Dog.prototype\` → \`Animal.prototype\` → \`Object.prototype\`, so \`instanceof Animal\` is \`true\` and \`describe\` is inherited.
- **The \`constructor\` property.** Replacing \`Dog.prototype\` threw away the object that had \`constructor: Dog\`; without the repair line, \`Dog.prototype.constructor\` would be \`Animal\`, found further up the chain. Forgetting it is the classic mistake with this pattern.
- **\`super.speak()\`** becomes \`Animal.prototype.speak.call(this)\`. Calling \`this.speak()\` there would call \`Dog\`'s own \`speak\` again, forever.

\`describe\` shows **polymorphism**: it is written once on \`Animal\`, calls \`this.kind()\`, and gets the dog's version for a dog.`,
  alternative: {
    code: `function Animal(name) {
  this.name = name;
}

Object.assign(Animal.prototype, {
  speak() {
    return \`\${this.name} makes a sound\`;
  },
  kind() {
    return "animal";
  },
  describe() {
    return \`\${this.name} (\${this.kind()})\`;
  },
});

function Dog(name, breed) {
  Animal.call(this, name);
  this.breed = breed;
}

Object.setPrototypeOf(Dog.prototype, Animal.prototype);

Object.assign(Dog.prototype, {
  speak() {
    return \`\${Animal.prototype.speak.call(this)}: woof\`;
  },
  kind() {
    return \`\${this.breed} dog\`;
  },
});

${DRIVER}`,
    note: "Instead of replacing Dog.prototype, keep the original one (with its constructor property) and change its prototype with Object.setPrototypeOf. Object.assign copies several methods onto a prototype at once.",
  },
});
