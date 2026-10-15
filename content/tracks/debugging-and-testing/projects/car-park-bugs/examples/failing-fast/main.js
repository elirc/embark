import { test, expect } from "hoist/test";

// A shoe size must be a whole number from 1 to 15.
function shoeLabel(size) {
  if (!Number.isInteger(size)) {
    throw new TypeError(`${JSON.stringify(size)} is not a whole number.`);
  }
  if (size < 1 || size > 15) {
    throw new RangeError(`${JSON.stringify(size)} is not a size from 1 to 15.`);
  }
  return `Size ${size}`;
}

console.log(shoeLabel(9));

try {
  shoeLabel(42);
} catch (error) {
  console.log(`${error.name}: ${error.message}`);
}

test("a normal size gets a label", () => {
  expect(shoeLabel(9)).toBe("Size 9");
});

test("a size above 15 is refused", () => {
  expect(() => shoeLabel(42)).toThrow(RangeError);
});

test("text is refused", () => {
  expect(() => shoeLabel("9")).toThrow(TypeError);
});
