import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "prototype",
  title: "Prototype",
  definition:
    "The object another object falls back on. When you read a property an [object](/reference/object) does not have, JavaScript looks for it on the object's prototype. `Object.create(proto)` makes a new object with `proto` as its prototype, `Object.getPrototypeOf(obj)` reads it, and the methods of a [class](/reference/class) live on `ClassName.prototype`, shared by every instance.",
  example: {
    files: {
      "main.js":
        'const pet = {\n  speak() {\n    return `${this.name} makes a sound`;\n  },\n};\nconst dog = Object.create(pet);\ndog.name = "Rex";\nconsole.log(dog.speak());\nconsole.log(Object.getPrototypeOf(dog) === pet);\nconsole.log(dog);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting `console.log(obj)` or `Object.keys(obj)` to show what the prototype provides. They show only the object's own properties.",
    "Using `obj.__proto__` in new code. It is an old accessor; use `Object.getPrototypeOf(obj)`.",
    "Thinking that assigning `child.x = 1` changes the prototype. Writing always creates or changes a property on the object itself.",
  ],
  lessons: ["objects-and-classes/prototypes"],
});
